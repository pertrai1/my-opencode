import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import yaml from "js-yaml";
import ts from "typescript";
import { effect } from "./helpers/permission-rules.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const metadata = text => yaml.load(text.match(/^---\r?\n([\s\S]*?)\r?\n---/)[1]);
const { config, error } = ts.parseConfigFileTextToJson("opencode.jsonc", read("opencode.jsonc"));
assert.equal(error, undefined);

test("modularity review forwards focus to the read-only architecture reviewer without shell expansion", () => {
  const command = read("commands/modularity-review.md");
  const { agent, subagent } = metadata(command);
  assert.equal(agent, "architecture-reviewer");
  assert.notEqual(subagent, false);
  assert.match(command, /\$ARGUMENTS/);
  assert.doesNotMatch(command, /!`/);
  const reviewer = metadata(read(`agents/${agent}.md`));
  assert.equal(reviewer.mode, "subagent");
  const rules = [...config.permissions, ...reviewer.permissions];
  for (const [action, resource] of [["edit", "report.md"], ["shell", "git status"], ["subagent", "general"]]) {
    assert.equal(effect(rules, action, resource), "deny", action);
  }
});

test("design and review consumers can load the shared skill without global prompt injection", () => {
  const skill = metadata(read("skills/balanced-coupling/SKILL.md"));
  assert.equal(skill.name, "balanced-coupling");
  assert.ok(skill.description.trim());
  assert.ok(!config.instructions.some(path => path.includes(skill.name)));
  for (const agent of ["architecture-reviewer", "design-author", "architecture-boundary-reviewer", "test-reviewer"]) {
    const prompt = read(`agents/${agent}.md`);
    const rules = [...config.permissions, ...metadata(prompt).permissions];
    assert.equal(effect(rules, "skill", skill.name), "allow", agent);
    assert.ok(prompt.includes(`\`${skill.name}\``), agent);
  }
});
