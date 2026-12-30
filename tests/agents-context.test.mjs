import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import yaml from "js-yaml";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const agents = read("AGENTS.md");
const skill = read("skills/harness-maintenance/SKILL.md");
const protocol = read("docs/agents/verification-evidence.md").replace(/\s+/g, " ");
const sections = text => text.split("\n").filter(line => /^##+ /.test(line)).map(line => line.replace(/^#+ /, ""));

// AGENTS.md loads in every project; rules for changing this repository load on demand.
const moved = ["Policy ownership and consistency", "Plugin and shared runtime changes", "Generated and vendored content", "Configuration changes"];

test("repository-only rules live in the harness-maintenance skill, not the global AGENTS.md", () => {
  const metadata = yaml.load(skill.match(/^---\n([\s\S]*?)\n---/)[1]);
  assert.equal(metadata.name, "harness-maintenance");
  assert.ok(metadata.description.length <= 1024);
  for (const section of moved) {
    assert.ok(sections(skill).includes(section), `skill must own ${section}`);
    assert.equal(sections(agents).includes(section), false, `AGENTS.md must not repeat ${section}`);
  }
  assert.match(agents, /load and follow the `harness-maintenance` skill \(`skills\/harness-maintenance\/SKILL\.md`\)/);
});

test("rules every project needs stay in AGENTS.md", () => {
  for (const section of ["Frontend A11Y", "Issue tracker", "Triage labels", "Domain docs", "CodeScene", "Code graph", "Task state", "Architecture reviews", "Verification evidence"]) {
    assert.ok(sections(agents).includes(section), `AGENTS.md must keep ${section}`);
  }
});

test("evidence rules have one source: the globally loaded protocol", () => {
  assert.match(agents, /globally loaded `~\/\.config\/opencode\/docs\/agents\/verification-evidence\.md` protocol/);
  assert.doesNotMatch(agents, /Never describe verification as fully passing/);
  for (const rule of [
    "use the observed error to distinguish a confirmed application failure from an environment restriction or an unresolved cause",
    "do not infer that an environment-blocked check would pass elsewhere",
    "Never call verification fully passing while a required check failed, was skipped, or was blocked",
  ]) assert.ok(protocol.includes(rule), `protocol must keep: ${rule}`);
});

test("global graph instructions route read-only reviews around the rebuild path", () => {
  const graph = agents.split("\n## Code graph\n")[1].split("\n## ")[0];
  const [readOnly, writable] = graph.split("\n").filter(line => line.startsWith("- **"));
  assert.match(readOnly ?? "", /Read-only reviews.*including `\/code-review`/);
  assert.match(readOnly, /before any graph query/i);
  assert.match(readOnly, /~\/\.config\/opencode\/docs\/agents\/review-risk\.md/);
  assert.match(readOnly, /Do not build or update the graph/);
  assert.match(readOnly, /use the scoped diff and source/);
  assert.match(writable ?? "", /When graph writes are allowed/);
  assert.match(writable, /list_graph_stats_tool.*build_or_update_graph_tool.*full_rebuild: true/);
});

// Static instruction contracts: these checks do not establish model adherence.
const handoff = read("docs/agents/verification-evidence.md")
  .split("\n## Reviewable PR descriptions and completion summaries\n")[1]
  ?.split("\n## ")[0].replace(/\s+/g, " ") ?? "";

test("PR handoff keeps the target template and summarizes each material file change", () => {
  assert.match(handoff, /Follow the target repository's PR template/);
  assert.match(handoff, /Overview/);
  assert.match(handoff, /each materially changed file/);
  assert.match(handoff, /group generated or repetitive files/);
});

test("PR handoff is skimmable: file table, early decisions and a verification table", () => {
  const [overview, verification = ""] = handoff.split("- **Evidence-first verification:**");
  assert.match(overview, /use a compact table with one row for each materially changed file/);
  assert.match(overview, /must decide something, list those decisions directly after the overview/);
  assert.match(overview, /Omit the list when there are none/);
  assert.match(verification, /three or more checks, use a compact table with one row per check and its result/);
  assert.match(verification, /Include failed, blocked, and not run checks as rows/);
  assert.match(verification, /state what the results do not prove directly below the table/);
});

test("PR verification makes before-and-after evidence and exact CI scope findable", () => {
  assert.match(handoff, /Evidence-first verification/);
  assert.match(handoff, /same frozen test or eval/);
  assert.match(handoff, /observed baseline failure.*candidate result.*known-good control/);
  assert.match(handoff, /CI run link.*tested revision/);
  assert.match(handoff, /not run.*reason/);
  assert.match(handoff, /do not infer an improvement from missing results/);
});

test("CI evidence names the tested commit without conflicting head-SHA rules", () => {
  assert.match(protocol, /bind CI results to the commit CI actually tested/);
  assert.match(handoff, /distinguishing the PR head from a tested integration commit/);
  assert.doesNotMatch(protocol, /bind CI results to its actual head SHA/);
});

test("reviewable artifacts are optional, attributable and safe to share", () => {
  assert.match(handoff, /when it materially helps/);
  assert.match(handoff, /artifact.*revision.*live or synthetic/);
  assert.match(handoff, /Use only authorized sharing destinations, redact sensitive data/);
  assert.match(handoff, /does not replace/);
});

test("PR review focus is distinct from verification and preserves proportional review", () => {
  assert.match(handoff, /Impact and review focus/);
  assert.match(handoff, /review-risk rubric/);
  assert.match(handoff, /For a mechanical change.*short/);
  assert.match(handoff, /do not create a second report/);
  assert.match(handoff, /This guidance grants no new permission to publish artifacts, post comments, or open or merge a PR/);
});

test("optional rich handoffs keep numeric risk and material decisions visible", () => {
  assert.match(handoff, /optional.*filled-segment meter/);
  assert.match(handoff, /numeric score and risk label in text/);
  assert.match(handoff, /the meter represents that score, not confidence or approval/);
  assert.match(handoff, /<details>.*<summary>/);
  assert.match(handoff, /Keep material findings, limits, and decisions visible/);
  assert.match(handoff, /plain Markdown.*when.*not supported/);
  assert.match(handoff, /no remote badge or tracking image/);
});
