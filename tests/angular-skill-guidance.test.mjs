import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import config from "../evals/angular-skill/guidance.mjs";
import prompt from "../evals/angular-skill/guidance-prompt.mjs";

const cases = JSON.parse(readFileSync(new URL("../evals/angular-skill/guidance-cases.json", import.meta.url), "utf8"));

// These tests check offline wiring, not model responses or rubric accuracy.
test("guidance cases cover version, runtime, resource, SSR and migration boundaries", () => {
  assert.deepEqual(cases.map(scenario => scenario.id), [
    "angular-17-1", "angular-17-2", "angular-17-3", "vitest-zoneless",
    "zone-jasmine", "resource-lifecycle", "http-resource-mutation",
    "ssr-private-data", "queries-projection", "defer-boundaries", "migration-boundaries",
    "v22-new-signal-form", "v21-new-signal-form", "v22-existing-reactive-form", "v22-stable-vs-preview",
  ]);
  assert.equal(new Set(cases.map(scenario => scenario.id)).size, cases.length);
  for (const scenario of cases) {
    assert.ok(scenario.task.trim());
    assert.ok(scenario.rubric.trim());
  }
});

test("model config preserves tasks and independent judgment rubrics without leaking answers", () => {
  assert.equal(config.tests.length, cases.length);
  assert.equal(config.evaluateOptions.maxConcurrency, 1);
  for (const [index, row] of config.tests.entries()) {
    assert.deepEqual(row.vars, { task: cases[index].task });
    assert.deepEqual(row.assert, [{ type: "llm-rubric", value: cases[index].rubric }]);
    const result = prompt({ vars: row.vars });
    assert.ok(result.includes(cases[index].task));
    assert.ok(!result.includes(cases[index].rubric));
  }
});

test("guidance prompt reads actual skill and every current reference", () => {
  const root = new URL("../skills/angular/", import.meta.url);
  const result = prompt({ vars: { task: "Review this Angular change." } });
  assert.ok(result.includes(readFileSync(new URL("SKILL.md", root), "utf8")));
  for (const file of readdirSync(new URL("references/", root)).filter(name => name.endsWith(".md"))) {
    assert.ok(result.includes(readFileSync(new URL(`references/${file}`, root), "utf8")), file);
  }
});

// Frozen documentation contracts; static text checks, not live model observations.
const readGuide = name => readFileSync(new URL(`../skills/angular/references/${name}.md`, import.meta.url), "utf8");
const normalized = text => text.replace(/\s+/g, " ");

test("forms distinguish v22 stable new signal-first forms from v21 preview", () => {
  const patterns = normalized(readGuide("patterns"));
  assert.match(patterns, /Signal Forms.*experimental in v21.*stable in v22/);
  assert.match(patterns, /new signal-first.*v22.*Signal Forms/);
  assert.match(patterns, /\[formField\].*schema/);
});

test("existing Reactive Forms are supported and previews require opt-in", () => {
  const patterns = normalized(readGuide("patterns"));
  assert.match(patterns, /existing form.*Reactive Forms.*remain supported/);
  assert.match(patterns, /v21.*explicit.*opt-in/);
});

test("stable resources remain read-only and Angular Aria stays version gated", () => {
  const patterns = normalized(readGuide("patterns"));
  const components = normalized(readGuide("components-and-templates"));
  assert.match(patterns, /resource.*httpResource.*stable in v22/);
  assert.match(patterns, /Use resources for reactive reads, not mutations/);
  assert.match(components, /Angular Aria.*stable in v22/);
  assert.match(components, /native HTML.*existing component/);
  assert.match(components, /@boundary.*developer preview.*opt-in/);
});
