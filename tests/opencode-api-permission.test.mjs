import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import yaml from 'js-yaml';
import { effect } from './helpers/permission-rules.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const { config, error } = ts.parseConfigFileTextToJson('opencode.jsonc', read('opencode.jsonc'));
assert.equal(error, undefined);

const schemaRequire = createRequire(import.meta.resolve('@opencode/schema/config'));
const { Schema } = await import(schemaRequire.resolve('effect'));
const { Permission } = await import('@opencode/schema/permission');
const validateRules = Schema.decodeUnknownSync(Permission.Ruleset, { onExcessProperty: 'error' });
const shared = validateRules(config.permissions);

function configuredAgents() {
  const entries = Object.entries(config.agents).map(([id, agent]) => [id, agent.permissions ?? []]);
  for (const file of readdirSync(new URL('agents/', root)).filter(name => name.endsWith('.md'))) {
    const frontMatter = read(`agents/${file}`).match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(frontMatter, `${file} needs front matter`);
    entries.push([file, yaml.load(frontMatter[1]).permissions ?? []]);
  }
  return entries;
}

// Policy regression, not API requests. These concrete method/path resources
// match the v2.7.0 Code Mode fetch authorization contract. Its API allowlist
// includes session reads and mutations; neither is granted by this config.
const resources = [
  'GET /api/session',
  'GET /api/session/synthetic-id/message',
  'POST /api/session',
  'POST /api/session/synthetic-id/prompt',
  'DELETE /api/session/synthetic-id',
  'POST /api/experimental/mcp/synthetic-server/connect',
];

for (const resource of resources) {
  test(`native API request denied by global and agent policy: ${resource}`, () => {
    const outcomes = [
      ['global', effect(shared, 'opencode_api', resource)],
      ...configuredAgents().map(([id, rules]) => [
        id, effect([...shared, ...validateRules(rules)], 'opencode_api', resource),
      ]),
    ];
    const unexpected = outcomes.filter(([, result]) => result !== 'deny');
    assert.deepEqual(unexpected, [], `unexpected effects for ${resource}`);
  });
}

test('the global deny covers future native API resources', () => {
  assert.deepEqual(shared.filter(rule => rule.action === 'opencode_api'), [
    { action: 'opencode_api', resource: '*', effect: 'deny' },
  ]);
});

test('API default deny does not remove existing Lean tools or widen Explore', () => {
  const lean = [...shared, ...config.agents.lean.permissions];
  assert.equal(effect(lean, 'execute', '*'), 'allow');
  assert.equal(effect(lean, 'webfetch', 'https://example.test/docs'), 'allow');
  assert.equal(effect(lean, 'websearch', '*'), 'allow');
  assert.equal(effect(lean, 'shell', 'git status'), 'allow');
  assert.equal(effect(lean, 'shell', 'rm example.txt'), 'deny');
  assert.equal(effect(lean, 'edit', 'src/example.ts'), 'allow');
  assert.equal(effect(lean, 'external_directory', '/other/project'), 'ask');
  const explore = [...shared, ...configuredAgents().find(([id]) => id === 'explore.md')[1]];
  assert.equal(effect(explore, 'execute', '*'), 'deny');
  assert.equal(effect(explore, 'edit', 'src/example.ts'), 'deny');
  assert.equal(effect(explore, 'subagent', '*'), 'deny');
  assert.equal(effect(explore, 'external_directory', '/other/project'), 'deny');
  assert.equal(config.mcp.servers['code-review-graph-explore'].codemode, false);
  assert.equal(effect(explore, 'code-review-graph-explore_detect_changes_tool', '*'), 'allow');
  assert.equal(effect(explore, 'code-review-graph-explore_build_or_update_graph_tool', '*'), 'deny');
  assert.equal(effect(lean, 'code-review-graph-explore_detect_changes_tool', '*'), 'deny');
});
