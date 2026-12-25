import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const repository = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const launcher = path.join(repository, "scripts/opencode-sbx.mjs");
const dockerfile = readFileSync(path.join(repository, "sandbox/Dockerfile"), "utf8");
const noAllowAll = "--env OPENCODE_CONFIG_CONTENT={}";

// Like the real sbx, `ls --quiet` prints names and `rm` fails unless confirmed.
// `exec -i` keeps what it is sent.
const sbxStub = `#!/bin/sh
[ "$1" = --version ] && exit 0
echo "sbx $*" >> "$STUB_DIR/log"
touch "$STUB_DIR/names"
case "$1" in
  ls) cat "$STUB_DIR/names" ;;
  create) [ -z "$STUB_CREATE_FAILS" ] || exit 7; echo "$3" >> "$STUB_DIR/names" ;;
  rm) [ -n "$STUB_CONFIRMS" ] || exit 1; : > "$STUB_DIR/names" ;;
  exec) if [ "$2" = -i ]; then mkdir -p "$STUB_DIR/config" && tar -C "$STUB_DIR/config" -xf -; fi ;;
esac
`;
const engineStub = `#!/bin/sh
engine=$(basename "$0")
if [ "$1" = version ]; then
  case " $STUB_UNUSABLE " in *" $engine "*) echo "$engine is unusable" >&2; exit 1 ;; esac
  exit 0
fi
echo "$engine $*" >> "$STUB_DIR/log"
`;

function git(cwd, ...args) {
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd, stdio: "pipe" });
}

function repo(directory) {
  mkdirSync(directory, { recursive: true });
  git(directory, "init", "--quiet");
  git(directory, "commit", "--quiet", "--allow-empty", "-m", "initial");
  return directory;
}

function sandbox(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "opencode-sbx-test-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const [home, bin, temp] = ["home", "bin", "tmp"].map(name => path.join(root, name));
  for (const directory of [home, bin, temp]) mkdirSync(directory);
  writeFileSync(path.join(bin, "sbx"), sbxStub, { mode: 0o755 });
  for (const engine of ["docker", "podman"]) writeFileSync(path.join(bin, engine), engineStub, { mode: 0o755 });
  const env = { ...process.env, HOME: home, TMPDIR: temp, STUB_DIR: root, PATH: `${bin}${path.delimiter}${process.env.PATH}` };
  for (const name of ["MY_OPENCODE_DIR", "SBX_NAME", "OPENCODE_SBX_TEMPLATE"]) delete env[name];
  return {
    root, home, temp,
    config: path.join(root, "config"),
    launch: (args, extra = {}) => spawnSync(process.execPath, [launcher, ...args], { encoding: "utf8", env: { ...env, ...extra } }),
    calls(prefix = "") {
      const log = path.join(root, "log");
      const lines = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
      rmSync(log, { force: true });
      return lines.filter(line => line.startsWith(prefix));
    },
  };
}

function readConfig(directory) {
  const file = path.join(directory, "opencode.jsonc");
  const { config, error } = ts.parseConfigFileTextToJson(file, readFileSync(file, "utf8"));
  assert.equal(error, undefined);
  return config;
}

test("launches a clone with the repository's permission rules in force", t => {
  const { home, launch, calls } = sandbox(t);
  const project = repo(path.join(home, "work/api"));
  const result = launch([project, "--cpus", "4", "--memory", "8g"]);
  assert.equal(result.status, 0, result.stderr);
  const log = calls();
  const create = log.find(line => line.startsWith("sbx create"));
  const [, name] = create.match(/--name (\S+)/);
  assert.match(name, /^opencode-api-[0-9a-f]{10}$/);
  assert.equal(create, `sbx create --name ${name} --skills=off ${noAllowAll} --clone --cpus 4 --memory 8g opencode ${project}`);
  assert.equal(log.at(-1), `sbx run ${noAllowAll} --name ${name}`);
});

test("projects with the same folder name, and direct mounts, never share a sandbox", t => {
  const { home, launch, calls } = sandbox(t);
  const [work, personal] = ["work/api", "personal/api"].map(name => repo(path.join(home, name)));
  for (const args of [[work], [personal], [work, "--direct"], [work, "--name", "spike"]]) launch(args);
  const creates = calls("sbx create");
  assert.equal(new Set(creates.map(line => line.match(/--name (\S+)/)[1])).size, 4);
  assert.deepEqual(creates.map(line => line.includes("--clone")), [true, true, false, true]);

  assert.match(launch([work]).stdout, /Reusing sandbox/);
  assert.deepEqual(calls("sbx create"), []);
});

test("--recreate replaces the sandbox only after sbx confirms the removal", t => {
  const { home, launch, calls } = sandbox(t);
  const project = repo(path.join(home, "api"));
  launch([project]);
  calls();

  const declined = launch([project, "--recreate"]);
  assert.equal(declined.status, 1);
  assert.match(declined.stderr, /`sbx rm opencode-api-\w+` did not complete/);
  assert.deepEqual(calls().map(line => line.split(" ")[1]), ["ls", "rm"]);

  assert.equal(launch([project, "--recreate"], { STUB_CONFIRMS: "1" }).status, 0);
  assert.deepEqual(calls().map(line => line.split(" ")[1]), ["ls", "rm", "create", "exec", "exec", "exec", "run"]);
});

test("refuses to share folders that hold credentials or host configuration", t => {
  const { root, home, launch, calls } = sandbox(t);
  const link = path.join(root, "home-link");
  symlinkSync(home, link);
  for (const name of [".ssh", ".config/tool"]) mkdirSync(path.join(home, name), { recursive: true });
  const refused = (directory, reason, ...args) => {
    const result = launch([directory, ...args]);
    assert.equal(result.status, 1, directory);
    assert.match(result.stderr, reason);
  };
  for (const directory of ["/", root, home, link]) refused(directory, /contains your home directory/, "--direct");
  for (const name of [".ssh", ".config/tool"]) refused(path.join(home, name), /hidden folders/, "--direct");
  for (const directory of [repository, path.join(repository, "scripts")]) refused(directory, /Refusing to (mount|share)/, "--direct");

  const plain = path.join(home, "plain");
  mkdirSync(plain);
  refused(plain, /not a git repository[\s\S]*--direct/);
  const main = repo(path.join(home, "main"));
  git(main, "worktree", "add", "--quiet", path.join(home, "linked"));
  refused(path.join(home, "linked"), /linked Git worktree/);
  // Cloning a subfolder shares its whole repository, here the home directory
  repo(home);
  refused(plain, /contains your home directory/);
  assert.deepEqual(calls(), []);
});

test("stages only tracked config files and cleans up when sbx fails", t => {
  const { root, home, temp, config, launch } = sandbox(t);
  const project = repo(path.join(home, "api"));
  const configRepo = repo(path.join(root, "config-repo"));
  mkdirSync(path.join(configRepo, "plugins"));
  writeFileSync(path.join(configRepo, "opencode.jsonc"), "{}");
  writeFileSync(path.join(configRepo, "plugins/tracked.ts"), "");
  writeFileSync(path.join(configRepo, "outside-allowlist.md"), "");
  writeFileSync(path.join(configRepo, ".gitignore"), "service.json\n");
  git(configRepo, "add", ".");
  for (const name of [".npmrc", "credentials.json", "id_ed25519", "service.json"]) {
    writeFileSync(path.join(configRepo, "plugins", name), "secret");
  }
  const args = [project, "--config-repo", configRepo];

  const failed = launch(args, { STUB_CREATE_FAILS: "1" });
  assert.equal(failed.status, 7);
  assert.deepEqual(readdirSync(temp), []);

  const result = launch(args);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /does not track: .*plugins\/credentials\.json/);
  assert.deepEqual(readdirSync(config, { recursive: true }).sort(), ["opencode.jsonc", "plugins", "plugins/tracked.ts"]);
  assert.deepEqual(readdirSync(temp), []);
});

test("adapts the real configuration without touching its permissions", t => {
  const { home, config, launch } = sandbox(t);
  const project = repo(path.join(home, "api"));
  const original = readConfig(repository);
  assert.equal(launch([project]).status, 0);
  const staged = readConfig(config);
  assert.equal(staged.mcp.servers.codescene.environment.CS_ACCESS_TOKEN, "{env:CS_ACCESS_TOKEN}");
  assert.deepEqual(staged.mcp.servers["chrome-devtools"].command.slice(-3), ["--headless", "--executablePath", "/usr/bin/chromium"]);
  assert.ok(existsSync(path.join(config, "skills/codescene-mcp/references/setup.md")));
  delete original.mcp;
  delete staged.mcp;
  assert.deepEqual(staged, original);
});

test("--disable-local-mcps turns off every local server and keeps remote ones", t => {
  const { home, config, launch } = sandbox(t);
  assert.equal(launch([repo(path.join(home, "api")), "--disable-local-mcps"]).status, 0);
  for (const [name, server] of Object.entries(readConfig(config).mcp.servers)) {
    assert.equal(server.disabled, server.type === "local", name);
  }
  assert.equal(existsSync(path.join(config, "plugins/sonarqube-mcp.ts")), false);
});

for (const [engine, unusable] of [["docker", ""], ["podman", "docker"]]) {
  test(`--build-template builds with ${engine}, loads the image into sbx and never pulls it`, t => {
    const { home, launch, calls } = sandbox(t);
    const project = repo(path.join(home, "api"));
    const result = launch([project, "--build-template"], { STUB_UNUSABLE: unusable });
    assert.equal(result.status, 0, result.stderr);
    const [build, save, load, ...rest] = calls();
    const image = "docker.io/library/opencode-sbx-local:latest";
    const context = path.join(repository, "sandbox");
    assert.equal(build, `${engine} build -t ${image} -f ${context}/Dockerfile ${context}`);
    const [, archive] = load.match(/^sbx template load (\S+)$/);
    assert.equal(save, `${engine} image save -o ${archive} ${image}`);
    assert.match(rest.find(line => line.startsWith("sbx create")), /--template opencode-sbx-local:latest --pull never/);
    assert.deepEqual(readdirSync(path.join(home, ".cache")), []);
  });
}

test("--build-template explains why neither Docker nor Podman can be used", t => {
  const { home, launch, calls } = sandbox(t);
  const project = repo(path.join(home, "api"));
  const result = launch([project, "--build-template"], { STUB_UNUSABLE: "docker podman" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /needs Docker or Podman[\s\S]*docker is unusable[\s\S]*podman is unusable/);
  assert.deepEqual(calls(), []);
});

test("the template pins its base images and the MCP versions from opencode.jsonc", () => {
  for (const [line] of dockerfile.matchAll(/^FROM .*$/gm)) assert.match(line, /@sha256:[0-9a-f]{64}/);
  const { servers } = readConfig(repository).mcp;
  for (const name of ["codescene", "chrome-devtools", "llm-core"]) {
    assert.ok(dockerfile.includes(` ${servers[name].command[2]} `), `${name} version differs from sandbox/Dockerfile`);
  }
});
