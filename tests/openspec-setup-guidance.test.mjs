import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const doc = readFileSync(new URL("../docs/required-skills.md", import.meta.url), "utf8");
const section = doc.split("## Optional: use OpenSpec across repositories")[1].split("## Scope and verification")[0];

test("shared OpenSpec setup retains explicit scope, preview and store selection", () => {
  assert.match(section, /--scope global --tools opencode,codex/);
  assert.match(section, /openspec update "\$setup" --dry-run --json/);
  assert.match(section, /openspec context --json --store "\$store_id"/);
  assert.match(section, /root\.source.*store/);
  assert.match(section, /without writes/);
});

test("OpenSpec setup records the tested 2.4.2 shared-skill and store contract", () => {
  assert.match(section, /2\.4\.2/);
  assert.match(section, /seven shared skills/);
  assert.match(section, /v2\.4\.2\/docs\/cli\.md/);
});

test("OpenSpec refresh requires reviewing global edit and failure evidence", () => {
  assert.match(section, /globalSkills\.changes/);
  assert.match(section, /asks/);
  assert.match(section, /failures/);
  assert.match(section, /Do not use\s+`--force`/);
});
