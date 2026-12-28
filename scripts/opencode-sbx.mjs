#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// Runs OpenCode in a Docker Sandbox (sbx) with this repository's non-secret
// config. Setup, usage and security model: docs/docker-sandboxes.md

const CUSTOM_TEMPLATE_TAG = "opencode-sbx-local:latest";
const SANDBOX_CONFIG_DIR = "/home/agent/.config/opencode";

// Docker's OpenCode image uses this variable to allow every action, overriding
// opencode.jsonc. Emptying it keeps this repository's permission rules in force.
const SANDBOX_ENV = ["--env", "OPENCODE_CONFIG_CONTENT={}"];

const ALLOW_ITEMS = [
  "opencode.jsonc",
  "AGENTS.md",
  "RTK.md",
  "cli.json",
  "tui.json",
  "package.json",
  "package-lock.json",
  "agents",
  "commands",
  "docs/agents",
  "docs/codescene-setup.md",
  ".agents/docs/verification/README.md",
  "plugins",
  "scripts",
  "lib",
  "skills",
];

const HELP_TEXT = `Usage: opencode-sbx [PROJECT_DIR] [options]

The agent works in a private clone of the project's Git repository. Fetch its
commits with \`git fetch sandbox-<name>\` while the sandbox is running.

Options:
  --direct                 Mount the real project folder read-write, not a clone
  --name LABEL             Label used in the sandbox name (default: folder name)
  --config-repo DIR        Override my-opencode repo path (auto-detected via symlink)
  --template IMAGE         Custom container image for sbx create
  --build-template         Build sandbox/Dockerfile with Docker or Podman, and load it into sbx first
  --cpus N                 CPU limit for a new sandbox (default: all host CPUs)
  --memory SIZE            Memory limit for a new sandbox, such as 8g (default: half of host memory)
  --disable-local-mcps     Disable local stdio MCPs (recommended on stock base image)
  --share-skills           Use a separate sandbox with read-only shared skills (default: repository skills)
  --recreate               Remove the existing sandbox first (sbx asks to confirm)
  --dry-run                Stage & sanitize config, print actions, do not run sbx
  -h, --help               Show this help

Env overrides:
  MY_OPENCODE_DIR          Path to local pertrai1/my-opencode checkout
  SBX_NAME                 Default label used in the sandbox name
  OPENCODE_SBX_TEMPLATE    Default custom template image`;

function git(cwd, args) {
  const result = spawnSync(
    "git",
    ["-C", cwd, "-c", "core.fsmonitor=false", ...args],
    { encoding: "utf8" },
  );
  if (result.error) {
    throw new Error(`Failed to execute git: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(result.stderr.trim());
  }
  return result.stdout;
}

function isWithin(child, parent) {
  const relative = path.relative(parent, child);
  return (
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

// Clone mode exposes the whole repository read-only, even from a subfolder.
function findCloneRoot(projectDir) {
  let output;
  try {
    output = git(projectDir, [
      "rev-parse",
      "--path-format=absolute",
      "--show-toplevel",
      "--git-dir",
      "--git-common-dir",
    ]);
  } catch (error) {
    throw new Error(
      `Cannot clone ${projectDir} into a sandbox: ${error.message}\nUse a Git repository, or pass --direct to let the agent edit the real folder.`,
      { cause: error },
    );
  }
  const [root, gitDir, commonDir] = output.trimEnd().split("\n");
  if (gitDir !== commonDir) {
    throw new Error(
      `${projectDir} is a linked Git worktree, which sbx cannot clone. Run from the main checkout, or pass --direct.`,
    );
  }
  return fs.realpathSync.native(root);
}

function assertSafeToShare(sharedDir, { direct, hostConfigDirs }) {
  const home = fs.realpathSync.native(os.homedir());
  if (isWithin(home, sharedDir)) {
    throw new Error(
      `Refusing to share ${sharedDir}: it contains your home directory. Run from a project directory instead.`,
    );
  }
  if (
    isWithin(sharedDir, home) &&
    path.relative(home, sharedDir)
      .split(path.sep)
      .some((part) => part.startsWith("."))
  ) {
    throw new Error(
      `Refusing to share ${sharedDir}: hidden folders in your home directory hold credentials and host configuration. Use a checkout in a regular folder instead.`,
    );
  }
  const exposed = hostConfigDirs.find(
    (dir) => isWithin(sharedDir, dir) || isWithin(dir, sharedDir),
  );
  if (direct && exposed) {
    throw new Error(
      `Refusing to mount ${sharedDir} read-write: it overlaps ${exposed}, whose scripts and plugins run on your host. Omit --direct to work in a clone.`,
    );
  }
}

// Only Git-tracked files are staged, so ignored or stray secrets stay behind.
function stageConfig(configRepo, stagingDir, shareSkills) {
  const allowItems = shareSkills
    ? ALLOW_ITEMS.filter((item) => item !== "skills")
    : ALLOW_ITEMS;
  const listFiles = (...flags) =>
    git(configRepo, ["ls-files", "-z", ...flags, "--", ...allowItems])
      .split("\0")
      .filter(Boolean);

  const root = fs.realpathSync.native(configRepo);
  const tracked = new Set(listFiles());
  for (const file of tracked) {
    const src = path.join(root, file);
    // Tracked files deleted from the working tree have nothing to copy.
    const stat = fs.lstatSync(src, { throwIfNoEntry: false });
    if (!stat) continue;
    if (fs.realpathSync.native(path.dirname(src)) !== path.dirname(src)) {
      throw new Error(`Refusing to stage ${file}: symlinked parent directory.`);
    }
    if (stat.isSymbolicLink()) {
      const link = fs.readlinkSync(src);
      const target = path.resolve(path.dirname(src), link);
      const relative = path.relative(root, target).split(path.sep).join("/");
      // Only relative links to separately tracked, ordinary staged files are safe.
      if (
        file === "opencode.jsonc" ||
        path.isAbsolute(link) ||
        !isWithin(target, root) ||
        !tracked.has(relative) ||
        fs.realpathSync.native(target) !== target ||
        fs.realpathSync.native(src) !== target ||
        !fs.lstatSync(target).isFile()
      ) {
        throw new Error(`Refusing to stage ${file}: unsafe or unstaged symlink target.`);
      }
    } else if (!stat.isFile()) {
      throw new Error(`Refusing to stage ${file}: expected a regular file.`);
    }
    fs.cpSync(src, path.join(stagingDir, file), { verbatimSymlinks: true });
  }

  const untracked = listFiles("--others", "--exclude-standard");
  if (untracked.length > 0) {
    console.error(
      "Warning: skipping config files that Git does not track: %s",
      untracked.join(", "),
    );
  }
}

function parseJsonc(text) {
  const withoutComments = text.replace(
    /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_match, string) => string ?? "",
  );
  const withoutTrailingCommas = withoutComments.replace(
    /("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g,
    (_match, string) => string ?? "",
  );
  return JSON.parse(withoutTrailingCommas);
}

function adaptConfigForSandbox(stagingDir, disableLocalMcps) {
  const configPath = path.join(stagingDir, "opencode.jsonc");
  const config = parseJsonc(fs.readFileSync(configPath, "utf8"));
  const servers = config.mcp?.servers ?? {};

  // The host's token file is not in the sandbox; sbx supplies this variable
  if (servers.codescene) {
    servers.codescene.environment = {
      ...servers.codescene.environment,
      CS_ACCESS_TOKEN: "{env:CS_ACCESS_TOKEN}",
    };
  }
  // The template has Debian's Chromium and no display
  servers["chrome-devtools"]?.command.push(
    "--headless",
    "--executablePath",
    "/usr/bin/chromium",
  );

  if (disableLocalMcps) {
    for (const server of Object.values(servers)) {
      if (server.type === "local") server.disabled = true;
    }
    // This plugin turns the SonarQube server back on in some projects
    fs.rmSync(path.join(stagingDir, "plugins", "sonarqube-mcp.ts"), {
      force: true,
    });
  }

  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function listStagedFiles(rootDir, maxDepth = 2) {
  const results = ["."];
  function walk(currentDir, depth) {
    if (depth > maxDepth) return;
    const entries = fs
      .readdirSync(currentDir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const rel = `./${path.relative(rootDir, fullPath).split(path.sep).join("/")}`;
      results.push(rel);
      if (entry.isDirectory() && depth < maxDepth) {
        walk(fullPath, depth + 1);
      }
    }
  }
  walk(rootDir, 1);
  return results;
}

// Include the creation-time skills mode in the identity: a later invocation
// must never use a different mode to clean or populate an existing sandbox.
// Omit it only when detecting an old launcher name that cannot prove its mode.
function buildSandboxName(label, projectDir, direct, skillsMode) {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 36)
    .replace(/^-+|-+$/g, "");
  const hash = createHash("sha256").update(projectDir);
  if (skillsMode) hash.update("\0").update(skillsMode);
  const parts = ["opencode", slug, hash.digest("hex").slice(0, 10), direct ? "direct" : ""];
  return parts.filter(Boolean).join("-");
}

function hasCommand(cmd) {
  const check = spawnSync(cmd, ["--version"], { stdio: "ignore" });
  return check.error?.code !== "ENOENT";
}

function isWsl() {
  try {
    return /microsoft/i.test(fs.readFileSync("/proc/version", "utf8"));
  } catch {
    // /proc/version is unavailable, so assume this is not WSL
    return false;
  }
}

function runChecked(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, { stdio: "inherit", ...options });
  if (result.error) {
    throw new Error(`Failed to execute ${cmd}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const summary = [cmd, ...args.slice(0, 2)].join(" ");
    const error = new Error(`\`${summary}\` did not complete.`);
    error.exitCode = result.status ?? 1;
    throw error;
  }
  return result;
}

function sandboxNames() {
  const result = runChecked("sbx", ["ls", "--quiet"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  return new Set(result.stdout.split(/\r?\n/));
}

// `version` also contacts the Docker daemon, which may be stopped or refuse this user
function findImageBuilder() {
  const problems = [];
  for (const builder of ["docker", "podman"]) {
    const check = spawnSync(builder, ["version"], {
      encoding: "utf8",
      stdio: ["ignore", "ignore", "pipe"],
    });
    if (check.status === 0) return builder;
    const reason = check.error ? "not found in PATH" : check.stderr.trim();
    problems.push(`  ${builder}: ${reason}`);
  }
  throw new Error(
    `--build-template needs Docker or Podman, and neither can be used:\n${problems.join("\n")}`,
  );
}

function buildAndLoadTemplate(dockerfile) {
  const builder = findImageBuilder();
  // Podman would store a short tag under localhost/, where sbx does not look
  const image = `docker.io/library/${CUSTOM_TEMPLATE_TAG}`;
  console.log(
    "Building custom sandbox template '%s' with %s...",
    CUSTOM_TEMPLATE_TAG,
    builder,
  );
  runChecked(builder, [
    "build",
    "-t",
    image,
    "-f",
    dockerfile,
    path.dirname(dockerfile),
  ]);

  // The archive is several GB, too large for a RAM-backed temp directory
  const cacheRoot = path.join(os.homedir(), ".cache");
  fs.mkdirSync(cacheRoot, { recursive: true });
  const exportDir = fs.mkdtempSync(path.join(cacheRoot, "opencode-sbx-"));
  try {
    const archive = path.join(exportDir, "template.tar");
    runChecked(builder, ["image", "save", "-o", archive, image]);
    runChecked("sbx", ["template", "load", archive]);
  } finally {
    fs.rmSync(exportDir, { recursive: true, force: true });
  }
}

function streamStagingToSandbox(stagingDir, sandboxName, shareSkills) {
  const tarResult = spawnSync("tar", ["-C", stagingDir, "-cf", "-", "."], {
    maxBuffer: 100 * 1024 * 1024,
  });
  if (tarResult.error) {
    throw new Error(
      `Failed to archive staged config with tar: ${tarResult.error.message}`,
    );
  }
  if (tarResult.status !== 0) {
    throw new Error(
      `tar failed while staging config: ${tarResult.stderr?.toString() ?? ""}`,
    );
  }

  // sbx puts shared skills in this folder, so keep it when they are on
  const keepSkills = shareSkills ? "! -name skills" : "";
  runChecked("sbx", [
    "exec",
    sandboxName,
    "--",
    "sh",
    "-c",
    `mkdir -p ${SANDBOX_CONFIG_DIR} && find ${SANDBOX_CONFIG_DIR} -mindepth 1 -maxdepth 1 ${keepSkills} -exec rm -rf {} +`,
  ]);

  runChecked(
    "sbx",
    [
      "exec",
      "-i",
      sandboxName,
      "--",
      "tar",
      "-C",
      SANDBOX_CONFIG_DIR,
      "-xf",
      "-",
    ],
    { input: tarResult.stdout, stdio: ["pipe", "inherit", "inherit"] },
  );
}

function main() {
  const scriptPath = fs.realpathSync(fileURLToPath(import.meta.url));
  const autoConfigRepo = path.resolve(path.dirname(scriptPath), "..");

  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      strict: true,
      options: {
        name: { type: "string" },
        "config-repo": { type: "string" },
        template: { type: "string" },
        direct: { type: "boolean", default: false },
        cpus: { type: "string" },
        memory: { type: "string" },
        "build-template": { type: "boolean", default: false },
        "disable-local-mcps": { type: "boolean", default: false },
        "share-skills": { type: "boolean", default: false },
        recreate: { type: "boolean", default: false },
        "dry-run": { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    console.error("Error: %s\n", error.message);
    console.error(HELP_TEXT);
    process.exit(1);
  }

  const { values, positionals } = parsed;
  if (values.help) {
    console.log("%s", HELP_TEXT);
    return;
  }

  if (positionals.length > 1) {
    console.error(
      "Error: expected at most one PROJECT_DIR positional argument.",
    );
    process.exit(1);
  }

  const [projectArg = process.cwd()] = positionals;
  const projectDir = fs.realpathSync.native(projectArg);
  const configRepo = path.resolve(
    values["config-repo"] ?? process.env.MY_OPENCODE_DIR ?? autoConfigRepo,
  );
  const { direct } = values;
  const skillsMode = values["share-skills"] ? "readonly" : "off";
  const label = values.name || process.env.SBX_NAME || path.basename(projectDir);
  const sandboxName = buildSandboxName(label, projectDir, direct, skillsMode);
  const legacyName = buildSandboxName(label, projectDir, direct);
  const disableLocalMcps = values["disable-local-mcps"];
  const buildTemplate = values["build-template"];
  const dryRun = values["dry-run"];
  let templateImage =
    values.template ?? process.env.OPENCODE_SBX_TEMPLATE ?? "";

  if (!fs.existsSync(path.join(configRepo, "opencode.jsonc"))) {
    console.error("Error: opencode.jsonc not found in %s", configRepo);
    process.exit(1);
  }

  assertSafeToShare(direct ? projectDir : findCloneRoot(projectDir), {
    direct,
    hostConfigDirs: [autoConfigRepo, fs.realpathSync.native(configRepo)],
  });

  if (!dryRun && !hasCommand("sbx")) {
    console.error("Error: sbx CLI not found in PATH.");
    process.exit(1);
  }

  if (process.platform === "linux") {
    if (!fs.existsSync("/dev/kvm")) {
      console.error(
        "Warning: /dev/kvm not found. Local sbx microVMs require KVM (and nested virt if inside WSL/VM).",
      );
    }
    if (projectDir.startsWith("/mnt/") && isWsl()) {
      console.error(
        "Warning: %s crosses the WSL/Windows boundary (/mnt/*). Keep workspace on the same side as sbx.",
        projectDir,
      );
    }
  }

  if (buildTemplate) {
    const dockerfile = path.join(configRepo, "sandbox", "Dockerfile");
    if (!fs.existsSync(dockerfile)) {
      console.error("Error: %s not found.", dockerfile);
      process.exit(1);
    }
    templateImage = CUSTOM_TEMPLATE_TAG;
    if (dryRun) {
      console.log(
        "[dry-run] build %s and load it into sbx as %s",
        dockerfile,
        templateImage,
      );
    } else {
      buildAndLoadTemplate(dockerfile);
    }
  }

  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-sbx-"));
  try {
    stageConfig(configRepo, stagingDir, values["share-skills"]);

    adaptConfigForSandbox(stagingDir, disableLocalMcps);

    if (dryRun) {
      console.log("[dry-run] repo:     %s", configRepo);
      console.log("[dry-run] project:  %s", projectDir);
      console.log("[dry-run] sandbox:  %s", sandboxName);
      console.log(
        "[dry-run] mode:     %s",
        direct ? "direct (read-write mount)" : "clone (project read-only)",
      );
      console.log("[dry-run] skills:   %s", skillsMode);
      console.log(
        "[dry-run] template: %s",
        templateImage === ""
          ? "docker.io/sbx/opencode:latest (default)"
          : templateImage,
      );
      console.log("[dry-run] disable-local-mcps: %s", disableLocalMcps ? 1 : 0);
      console.log("[dry-run] staged files:");
      for (const rel of listStagedFiles(stagingDir, 2)) {
        console.log("%s", rel);
      }
      return;
    }

    const names = sandboxNames();
    let exists = names.has(sandboxName);
    if (!exists && names.has(legacyName)) {
      throw new Error(
        `Existing sandbox '${legacyName}' has an unknown skills mode. Preserve its work first and remove it explicitly, or use --name to start a separate sandbox.`,
      );
    }
    if (exists && values.recreate) {
      console.log(
        "Removing sandbox '%s'. Work that exists only inside it will be lost.",
        sandboxName,
      );
      runChecked("sbx", ["rm", sandboxName]);
      exists = false;
    }

    if (exists) {
      console.log(
        "Reusing sandbox '%s'. Template, CPU and memory options need --recreate to change.",
        sandboxName,
      );
    } else {
      const createArgs = [
        "create",
        "--name",
        sandboxName,
        `--skills=${skillsMode}`,
        ...SANDBOX_ENV,
      ];
      if (!direct) createArgs.push("--clone");
      if (values.cpus) createArgs.push("--cpus", values.cpus);
      if (values.memory) createArgs.push("--memory", values.memory);
      if (templateImage) createArgs.push("--template", templateImage);
      // The local image is in no registry, so do not look for it there
      if (templateImage === CUSTOM_TEMPLATE_TAG) {
        createArgs.push("--pull", "never");
      }
      createArgs.push("opencode", projectDir);
      console.log(
        "Creating sandbox '%s' for %s (%s, skills=%s)...",
        sandboxName,
        projectDir,
        direct ? "direct mount" : "clone",
        skillsMode,
      );
      runChecked("sbx", createArgs);
    }

    console.log(
      "Syncing allowlisted my-opencode config into %s:%s ...",
      sandboxName,
      SANDBOX_CONFIG_DIR,
    );
    streamStagingToSandbox(stagingDir, sandboxName, values["share-skills"]);

    if (!values["share-skills"]) {
      spawnSync(
        "sbx",
        [
          "exec",
          sandboxName,
          "--",
          "sh",
          "-c",
          `if command -v node >/dev/null 2>&1; then node ${SANDBOX_CONFIG_DIR}/scripts/install-required-skills.mjs --home /home/agent || true; fi`,
        ],
        { stdio: "inherit" },
      );
    }
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }

  if (!direct) {
    console.log(
      "The agent works in a clone, without your uncommitted changes. While it runs, fetch its commits with: git fetch sandbox-%s",
      sandboxName,
    );
  }
  console.log("Launching OpenCode in sandbox '%s'...", sandboxName);
  const runResult = spawnSync(
    "sbx",
    ["run", ...SANDBOX_ENV, "--name", sandboxName],
    { stdio: "inherit" },
  );
  if (runResult.error) {
    throw new Error(`Failed to launch sbx run: ${runResult.error.message}`);
  }
  process.exit(runResult.status ?? 1);
}

try {
  main();
} catch (error) {
  console.error("Error: %s", error.message);
  process.exit(error.exitCode ?? 1);
}
