import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
