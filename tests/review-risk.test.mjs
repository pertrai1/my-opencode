import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import ts from "typescript";
import yaml from "js-yaml";
import check from "../evals/review-risk/mechanics.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const candidate = (header, r, c, u) => `${header}
Scope: PR base a -> head b.
Evidence:
- Reach (R${r}): supplied evidence.
- Consequence (C${c}): behavior inspected.
- Uncertainty (U${u}): known gaps.
Impact: consumers inspected.
Focus / gaps: missing verification; advisory, not approval.`;
const assessment = ([r = 0, c = 0, u = 0], total, budget, override = "none") => candidate(
  `Review risk (proposed): R${r} + C${c} + U${u} = ${total}/6; ${budget} (heuristic); override: ${override}.`, r, c, u,
);

test("mechanics enforce every rating combination, sum, budget and C2 override", () => {
  for (let r = 0; r <= 2; r++) for (let c = 0; c <= 2; c++) for (let u = 0; u <= 2; u++) {
    const total = r + c + u;
    const budget = c === 2 || total >= 4 ? "deep" : total >= 2 ? "focused" : "quick";
    assert.equal(check(assessment([r, c, u], total, budget, c === 2 ? "high consequence" : "none")).pass, true);
    assert.equal(check(assessment([r, c, u], (total + 1) % 7, budget)).pass, false);
  }
  assert.equal(check(assessment([1, 0, 0], 1, "deep", "credentials")).pass, true);
  assert.equal(check(assessment([1, 0, 0], 1, "quick", "credentials")).pass, false);
  assert.equal(check(assessment([0, 2, 0], 2, "focused")).pass, false);
  assert.equal(check(assessment([0, 2, 0], 2, "deep")).pass, false);
  assert.equal(check(assessment([1, 1, 0], 2, "quick")).pass, false);
});

test("mechanics reject malformed ratings, missing fields and invalid output", () => {
  const valid = assessment([1, 1, 0], 2, "focused");
  for (const output of [null, {}, "", valid.replace("R1", "R3"), valid.replace("C1", "C-1"), valid.replace("U0", "U0.5"), valid.replace("2/6", "7/6"), valid.replace("override: none", "override: ")]) {
    assert.equal(check(output).pass, false);
  }
  for (const label of ["Scope", "Evidence", "Impact", "Focus / gaps"]) {
    assert.equal(check(valid.split("\n").filter((line) => !line.startsWith(`${label}:`)).join("\n")).pass, false);
    if (label === "Evidence") continue;
    assert.equal(check(valid.replace(new RegExp(`${label}: [^\\n]+`), `${label}: `)).pass, false);
  }
  assert.equal(check(valid.replaceAll("\n", "\r\n")).pass, true);
});

test("mechanics accept Markdown Evidence styles and wrapped reasons", () => {
  const valid = assessment([1, 1, 0], 2, "focused");
  assert.equal(check(valid.replace("Evidence:", "Evidence:\n").replace(
    "- Reach (R1): supplied evidence.",
    "- **Reach (R1)** — supplied\n  evidence.",
  )).pass, true);
  assert.equal(check(valid.replace("Consequence (C1):", "Consequence (C1)")).pass, true);
  assert.equal(check(valid.replace("Consequence (C1):", "**Consequence (C1):**")).pass, true);
  assert.equal(check(valid.replace(".\nScope:", ".  \nScope:")
    .replace("Evidence:\n", "Evidence:\n\n").replace("\nImpact:", "\n\nImpact:")).pass, true);
});

test("mechanics reject a mismatched rating, missing reason, and old inline Evidence", () => {
  const valid = assessment([1, 1, 0], 2, "focused");
  for (const [before, after] of [["Reach (R1)", "Reach (R2)"],
    ["Consequence (C1)", "Consequence (C2)"], ["Uncertainty (U0)", "Uncertainty (U1)"]]) {
    const mismatch = check(valid.replace(before, after));
    assert.equal(mismatch.pass, false);
    assert.match(mismatch.reason, /rating does not match/);
  }
  assert.equal(check(valid.replace("Reach (R1): supplied evidence.", "Reach (R1)   ")).pass, false);
  const reversed = valid.replace(/(- Reach[^\n]+)\n(- Consequence[^\n]+)/, "$2\n$1");
  assert.equal(check(reversed).pass, false);
  assert.equal(check(valid.replace("\nImpact:", "\n- Other: extra reason.\nImpact:")).pass, false);
  assert.equal(check(valid.replace("- Uncertainty (U0): known gaps.\n", "")).pass, false);
  assert.equal(check(valid.replace("Uncertainty (U0): known gaps.", "Uncertainty (U0):")).pass, false);
  assert.equal(check(valid.replace("Uncertainty (U0): known gaps.", "**Uncertainty (U0)** —")).pass, false);
  const legacy = check(valid.replace(/Evidence:[\s\S]+?(?=Impact:)/, "Evidence: R2 local callers.\n"));
  assert.equal(legacy.pass, false);
  assert.match(legacy.reason, /three separate bullets/);
});

test("R2 alone requires at least focused review without a separate override", () => {
  assert.equal(check(assessment([2, 0, 0], 2, "focused")).pass, true);
  assert.equal(check(assessment([2, 0, 0], 2, "quick")).pass, false);
});

test("mechanical success cannot establish semantic judgment", () => {
  // If the actual evidence were an authorization bypass, this would be wrong.
  // Mechanics deliberately cannot infer that failure from free-form evidence.
  const unjustified = assessment([0, 0, 0], 0, "quick").replace("supplied evidence", "one-line authorization bypass with unknown consumers");
  assert.equal(check(unjustified).pass, true);
  assert.match(check(unjustified).reason, /semantic judgment remains unverified/);
});

test("all five YAML examples retain evidence and separate semantic review notes", () => {
  const examples = yaml.load(read("evals/review-risk/examples.yaml"));
  assert.equal(examples.length, 5);
  for (const { description, vars } of examples) {
    assert.ok(vars.evidence.trim(), description);
    assert.ok(vars.semantic_review.trim(), description);
    assert.equal(check(vars.candidate).pass, true, description);
  }
  const config = yaml.load(read("evals/review-risk/promptfooconfig.yaml"));
  assert.deepEqual(config.providers, ["echo"]);
  assert.equal(config.tests, "file://examples.yaml");
});

test("global trigger and review command resolve to the one shared rubric", () => {
  const { config, error } = ts.parseConfigFileTextToJson("opencode.jsonc", read("opencode.jsonc"));
  assert.equal(error, undefined);
  assert.ok(config.instructions.includes("~/.config/opencode/docs/agents/style-guide.md"));
  for (const [path, target] of [["docs/agents/style-guide.md", "review-risk.md"], ["commands/code-review.md", "../docs/agents/review-risk.md"]]) {
    const source = read(path);
    const link = source.match(/\[proposed review-risk rubric\]\(([^)]+)\)/)?.at(1);
    assert.equal(link, target, path);
    assert.equal(new URL(link, new URL(`../${path}`, import.meta.url)).href, new URL("../docs/agents/review-risk.md", import.meta.url).href);
    assert.match(source, /`~\/\.config\/opencode\/docs\/agents\/review-risk\.md`/);
  }
  const command = read("commands/code-review.md");
  assert.match(command, /Do not edit files, apply patches, or change the repository state/);
  assert.match(command, /skip it and apply the existing manual rules to the full scoped/);
  assert.match(command, /Do not remove a router-selected reviewer/);
  assert.match(command, /Independently assess reach, consequence, and uncertainty/);
  assert.match(command, /Do not post remote comments or publish changes/);
  assert.match(command, /Do not use `--include-untracked` in this read-only command/);
});

test("PR and explicit base/head comparisons resolve reproducible revisions", () => {
  for (const path of ["commands/code-review.md", "docs/agents/review-risk.md"]) {
    const scope = read(path).replace(/\s+/g, " ");
    assert.match(scope, /For a PR or explicit base\/head comparison/);
    assert.match(scope, /branch names or tags without a PR/);
    assert.match(scope, /resolve and record the exact base and head SHAs/i);
    assert.match(scope, /record (?:the |its )?merge-base SHA/i);
  }
});

test("documented working-tree diff commands preserve both layers and the Git index", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "review-risk-scope-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });
  const write = (path, content) => writeFileSync(join(cwd, path), content);
  const helper = "shared helper.js";
  const oldCode = "export const value = 1;\n";
  const stagedCode = "export const value = 200;\n";
  git("init", "--quiet");
  write(helper, oldCode);
  write("README.md", "original\n");
  git("add", "--", helper, "README.md");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "--quiet", "-m", "fixture");
  const head = git("rev-parse", "HEAD").trim();
  write(helper, stagedCode);
  git("add", "--", helper);
  write(helper, oldCode);
  write("README.md", "changed\n");

  const scope = read("docs/agents/review-risk.md");
  const options = [...scope.matchAll(/^GIT_OPTIONAL_LOCKS=0 git -c diff\.autoRefreshIndex=false diff ((?:--cached )?--name-only -z(?: "\$REVIEW_HEAD")? --)$/gm)];
  assert.equal(options.length, 2, "document a command for each Git diff layer");
  const paths = (output) => output.split("\0").filter(Boolean);
  const index = join(cwd, ".git", "index");
  assert.deepEqual(paths(git("diff", "--name-only", "-z", head, "--")), ["README.md"]);
  const before = readFileSync(index);
  const layers = options.map(([, flags]) => paths(execFileSync("git", [
    "-c", "diff.autoRefreshIndex=false", "diff",
    ...flags.split(" ").map((flag) => flag === '"$REVIEW_HEAD"' ? head : flag),
  ], { cwd, env: { ...env, GIT_OPTIONAL_LOCKS: "0" }, encoding: "utf8" })));
  assert.deepEqual(layers, [[helper], ["README.md", helper]]);
  assert.equal(git("show", `:${helper}`), stagedCode);
  assert.deepEqual(readFileSync(index), before);
});

test("the final synthesis starts with a verdict and actionable overview before findings and risk", () => {
  const command = read("commands/code-review.md");
  const synthesis = command.split("Open your final synthesis with **Review at a glance**:").at(1);
  assert.ok(synthesis, "require the overview at the start of final synthesis");
  const [overview = "", detail = ""] = synthesis.split("Below that,");
  assert.deepEqual(
    [...overview.matchAll(/^- \*\*([^*]+):\*\*/gm)].map((match) => match.at(1)),
    ["Verdict", "What changed", "Start here", "Verification"],
  );
  const prose = overview.replace(/\s+/g, " ");
  assert.match(prose, /Verdict:\*\* your independent judgment/);
  assert.match(prose, /What changed:\*\* group the changes by behavior/);
  assert.match(prose, /Start here:\*\* give one concrete check and an exact link/);
  assert.match(prose, /Verification:\*\* name which checks ran and their results/);
  assert.match(prose, /List skipped checks and unverified behavior separately/);
  assert.match(prose, /Confirm the actual checkout and named step/);
  assert.match(prose, /mismatched or unknown scope stays unverified/);
  assert.match(prose, /Offline CI does not establish live behavior/);
  assert.match(detail, /inline findings[\s\S]+existing compact R\/C\/U assessment/);
});

test("changed-file navigation follows the overview and stays separate from review findings", () => {
  const command = read("commands/code-review.md");
  const map = command.match(/Below that, add a standalone \*\*Changed files\*\* map([\s\S]*?)Then give the inline findings/)?.at(1);
  assert.ok(map, "require a separate map below the overview and above findings");
  const prose = map.replace(/\s+/g, " ");
  assert.match(prose, /navigation, not proof of independent per-file review/);
  assert.match(prose, /On small reviews, give one short line per file, most useful first/);
  assert.match(prose, /On larger reviews, list the most useful files first and group repetitive files with counts/);
  assert.match(prose, /Label grouped or partial scope/);
  assert.match(prose, /GitHub comment.*collapse only the map.*plain Markdown heading and list/);
});

test("changed-file navigation points to the inspected patch, including both local layers", () => {
  const command = read("commands/code-review.md").replace(/\s+/g, " ");
  assert.match(command, /Use exact paths from the inspected diff/);
  assert.match(command, /Link to the exact assessed diff where possible/);
  assert.match(command, /label a SHA-pinned source link as source, not as the diff/);
  assert.match(command, /not substitute a moving branch, PR tip, or HEAD/);
  assert.match(command, /one row with separate staged and unstaged references, even when the edits cancel/);
});

test("the specialist handoff provides exact evidence without revealing prior judgments", () => {
  const command = read("commands/code-review.md");
  const handoff = command.match(/When invoking a specialist reviewer, pass:([\s\S]*?)Then answer this question/)?.at(1);
  assert.ok(handoff, "require a specialist handoff before synthesis");
  const prose = handoff.replace(/\s+/g, " ");
  assert.match(prose, /relevant behavior groups, with their files and exact diff, source, or test links/);
  assert.match(prose, /exact assessed base\/head .*captured working-tree snapshot/);
  assert.match(prose, /full relevant diff and both layers where applicable/);
  assert.match(prose, /Ask for independent findings/);
  assert.match(prose, /Withhold author, bot, and parent verdicts and scores until the specialist returns its own assessment/);
});
