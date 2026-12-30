# My Opencode Config

Global configuration for [opencode](https://opencode.ai).

See the [cheat sheet](docs/cheat-sheet.md) for which command, agent, or skill to use in a given situation, and the [architecture diagram](docs/ARCHITECTURE.md) for how they connect.

## Runtime requirements

This repository supports Node.js **22.22.2+ within 22.x** or **24.15.0+ within 24.x**, with npm **10 or 11**. Node 23, 25 and 26 are not supported. `package.json` is the authoritative range; CI runs strict installs and all checks on both minimum versions and current releases of both majors. The `packageManager` value remains the npm 10.9.9 reference version, not a requirement to downgrade a supported npm 11 installation.

Before installing, check `command -v node`, `node -v`, and `npm -v`, then run `npm run verify:toolchain` from this repository. Use your existing version manager to select a supported version for this shell/project; do not change other projects' pins or your system default. For nvm users, `nvm install 24` followed by `nvm use 24` selects the newer supported line (or use `22` to retain that line). Recheck the toolchain, then run `npm ci --engine-strict` and `npm run ubs`. If the verifier suggests `npm install --global` to repair an unsupported npm version, use it only inside your version-manager-isolated Node installation; otherwise select a compatible managed toolchain rather than changing system npm. These commands are suggestions, not automatic repairs; use the dependency's own runtime requirements in other projects.

## What's configured

- **Models** — `opencode.jsonc` defaults to OpenAI `gpt-6.2-sol#high` and sets model-level `high` reasoning effort for `gpt-6.2-sol`. The inline `lean`, `build`, and `plan` agents use `gpt-6.3-astra#high`, `gpt-6.2-sol`, and `gpt-6.3-astra`, respectively. Jev routes use the same models as their agents. See the assignments below for Markdown agents.
- **Default agent** — `lean`, a reduced-context build agent for routine local work. Use `build` for the full toolset and `plan` when you explicitly want planning behavior.
- **Agent style guide** — `docs/agents/style-guide.md` documents the repository's guidance for agent responses, implementation notes, plans, code reviews, code comments, and user-facing documentation. The shared OpenCode instruction path is configured separately at `~/.config/opencode/docs/agents/style-guide.md`. The guide summarizes [Google's developer documentation style guide](https://developers.google.com/style) with repository-specific precedence rules.
- **Providers** — `opencode.jsonc` overrides OpenAI settings. Other providers are managed through OpenCode's `/connect`.
- **Permissions** — V2 ordered `permissions` rules allow reads, edits, subagent launches, and normal shell commands; destructive operations (`rm`, `rmdir`, `unlink`, `git clean`, `git reset --hard`, destructive `git restore`/`checkout --`, force-push, remote deletion, tag deletion, `git rebase`) are denied. `.env` reads are denied and `.env.example` remains readable. An explicit global `external_directory` rule asks before access outside the active Location and its project worktree; `explore` retains its stricter deny.
- **LSP** — enabled for code intelligence.
- **Compaction** — auto with a 12K token buffer (v2 `compaction.buffer`).
- **References** — `workflow` points at `docs/agents`, and `reviewers` points at `agents`, so those paths are available as named OpenCode references.
- **Tool output** — schema-backed truncation limits via `tool_output` (`max_lines: 2000`, `max_bytes: 51200`).
- **TUI** — [`cli.json`](cli.json) holds OpenCode V2 preferences, including the `tokyonight` theme, mouse input, and attention notifications with sound.

OpenCode v2 allows external directories by default. This repository's explicit
rule applies to external paths used by `read`, `edit`, `write`, and `patch`, and
to external shell working directories and paths inferred by the shell scanner.
Shell path inference is best effort; this rule is not an operating-system sandbox.
Later agent rules or other configuration can change the effective policy, and
saved project approvals can satisfy an `ask`; configured denies remain enforced.
The wildcard rule uses no machine-specific paths. Restart OpenCode on each
computer after updating its configuration. See the [v2 permissions documentation](https://opencode.ai/v2/docs/permissions/#directories).

OpenCode [v2.7.0](https://opencode.ai/changelog/v2.7.0) enables the native
Code Mode API in local sessions by default. The global `opencode_api` permission
denies all `fetch("opencode:///api/...")` requests, including session reads and
mutations, without changing the separate `webfetch`, `execute`, or `shell` rules.
There are no agent-specific exceptions in this repository. A future selected-session
workflow must authorize its exact read-only scope separately; do not grant a
wildcard session-history read. This rule does not block the shell CLI, built-in
session tools, or the older shell-gated native API in v2.6 local/dev builds.
The existing Explore `execute` deny and direct read-only graph route remain
unchanged. Restart OpenCode after updating.

### Agent model assignments

| Model | Agents |
| --- | --- |
| `openai/gpt-6.3-astra#xhigh` | `architecture-reviewer`, `design-author`, `frontend-a11y-reviewer`, `proposal-author`, `task-planner` |
| `openai/gpt-6.3-astra#high` | `prompt-agent` |
| `openai/gpt-6.2-sol#xhigh` | `architecture-boundary-reviewer`, `change-verifier`, `performance-reviewer`, `production-readiness-reviewer`, `sdlc-orchestrator`, `security-audit-reviewer`, `spec-author`, `spec-syncer`, `tdd-orchestrator`, `test-reviewer`, `type-author` |
| `openai/gpt-6.2-sol#high` | `test-author` |
| `openai/gpt-6.2-sol#medium` | `implementer` |
| `openai/gpt-6.2-sol` (no explicit variant) | `explore` |

Subagents with configured models use those selections. A primary agent's configured model does not switch an existing session's selected model when you change agents; select the model separately for `sdlc-orchestrator` or `tdd-orchestrator` when its `#xhigh` tier matters. The same applies when switching among the inline `lean`, `build`, and `plan` agents.

Command-level model selections are separate: `/code-review` configures `openai/gpt-6.3-astra`, `/halstead` configures `openai/gpt-6-luna#medium`, and `/audit` configures `openai/gpt-6.3-astra#xhigh`.

## Language and framework guidance

The [Node.js skill](skills/nodejs/SKILL.md) applies to Node APIs, workers, CLIs,
libraries, and scripts, including Node packages within mixed monorepos. It loads
curated references by task and excludes browser-only edits. Source provenance and
CC-BY-SA-4.0 attribution accompany the adapted reference documents. See the
[offline and optional live eval commands](evals/nodejs-skill/README.md). Restart
OpenCode after installing updated skill files so discovery reflects the change.

The [Angular skill](skills/angular/SKILL.md) loads when a project contains `angular.json` or `@angular/core`, or for Angular components, templates, services, routing, security, configuration, and tests.

The [`skills/modern-web-guidance/`](skills/modern-web-guidance/SKILL.md) skill searches current best-practice guides before you choose an unfamiliar web API, UI pattern, compatibility fallback, or performance technique in HTML, CSS, or client JavaScript. `frontend-a11y` and `codescene-mcp` depend on it; see [required skills](docs/required-skills.md).

## Work intake

Use `/intake <request>` to create a tracker-neutral local work item for a request that must survive the current session. The command classifies the request, records acceptance criteria and an initial route, and writes `work.json`, `request.md`, and `progress.md` under `.agents/work/<work-id>/` in the selected target repository. The `skills/work-intake/` skill defines the intake rules, and `AGENTS.md` loads it for substantial work.

For direct use from a target repository:

```sh
node ~/.config/opencode/scripts/work-item.mjs create \
  --request "Add ellipsis behavior to the search input" \
  --type feature \
  --risk low \
  --route light-task \
  --acceptance "Long values are visually truncated"
```

Inspect or resume a record with `node ~/.config/opencode/scripts/work-item.mjs show <work-id>` or `resume <work-id>`, and list records with `node ~/.config/opencode/scripts/work-item.mjs list`.

For three or more meaningful steps or multiple deliverables, agents maintain a
session checklist with `todowrite` (`experimental.todo: true`, allowed for lean).
Substantial work spanning files or stages also gets a durable checkpoint in the
active work item's `progress.md`; existing workflow checkpoints are reused.
Read-only tasks respect their edit restrictions.

`resume` returns intake metadata only. Read `progress.md` for current acceptance
criteria, remaining steps, checks, blockers, and the next action, then reconstruct
the checklist. Do the same after compaction. See the
[work-item checkpoint protocol](docs/agents/work-items.md) for ownership, update
triggers, and the template. Reload configuration with `/reload` after changing
todo settings.

## Discovery and explanation

Commands that find unknowns before implementation and build understanding after it. See the [cheat sheet](docs/cheat-sheet.md#before-building) for when to use each.

- `commands/blindspot.md` — read-only pre-planning pass that surfaces a task's unknown unknowns, ranked by architectural impact.
- `commands/interview.md` — read-only, one-question-at-a-time interview that resolves ambiguities before planning, highest-impact first. Returns the brief in chat.
- `commands/prototype.md` — throwaway mocked prototype with fake data, written under `.agents/prototypes/`, to find unknowns before wiring real code.
- `commands/explain.md` — HTML explainer plus quiz for a finished change, written under `.agents/docs/explainers/`, to review before merge. Not verification evidence.
- [Implementation notes](docs/agents/work-items.md#implementation-notes) — a decision log kept beside the work item's checkpoint; `/explain` reads it.
- `skills/socratic-code-mentor/` — mentoring mode for building a project to learn how it works. You write the core; the agent does the rest. It loads when you ask to be taught or for hints only, not for normal feature work.

## Graph

- **`code-review-graph`** (local MCP) — the [Code Review Graph](https://code-review-graph.com) server for every repository you open. OpenCode starts it in the session's workspace, so one global entry serves each repository. Inside a git repository it runs with `--auto-watch`, which updates the graph as files change while the session runs; elsewhere, such as a home or temporary folder, it starts without the watcher. The graph is stored in the repository's `.code-review-graph/` directory, which ignores itself in git. A global rule denies `apply_refactor_tool`, which writes source files without `edit` permission checks; only `build` re-allows it.
- **`code-review-graph-explore`** (local MCP, Code Mode off) — a second server for the `explore` agent, which denies `execute` and therefore cannot reach Code Mode tools. A global rule hides this server's tools from every other agent; `agents/explore.md` re-allows seven read-only tools: `list_graph_stats_tool`, `get_minimal_context_tool`, `query_graph_tool`, `traverse_graph_tool`, `get_impact_radius_tool`, `get_review_context_tool`, and `detect_changes_tool`. Building, embedding, and refactoring stay denied. This adds one idle process (about 50–100 MB) per OpenCode workspace.
- `AGENTS.md` → **Code graph** — allows a full rebuild of a missing or stale graph only when graph writes are allowed. Read-only reviews follow the [review-risk preflight](docs/agents/review-risk.md#required-graph-call-for-shared-code-handoffs) instead.
- `plugins/crg-plugin.ts` — checks the graph at the Git worktree root and updates it after file edits. Pre-commit analysis uses the shell command's working directory.

## Review

- [Proposed review-risk rubric](docs/agents/review-risk.md) — start here for advisory risk assessments during PR preparation, change handoffs, and independent review; includes evidence requirements and suggested review depth.
- [PR handoff guide](docs/agents/pr-handoff.md) — loaded on demand for PR descriptions and change handoffs; covers the changed-files table, reviewer decisions, verification table, and which model, agent, and harness did the work.
- [Agent attribution policy](docs/agents/agent-attribution.md) — loaded on demand before an agent posts through a human or shared account; keeps the agent visible and separate from human approval.
- `agents/architecture-boundary-reviewer.md` — narrow, diff-only companion to `architecture-reviewer`; checks changed dependency and public-API edges for boundary violations.
- `agents/architecture-reviewer.md` — broader architectural reviewer for pre-implementation fitness and post-implementation drift.
- [`/modularity-review [focus]`](commands/modularity-review.md) — ask the architecture reviewer which changes would require coordinated edits or releases. It samples existing code even with a clean working tree and returns findings in chat. Try `/modularity-review src/orders` or `/modularity-review why does replacing a payment provider affect checkout?`.
- The [Balanced Coupling skill](skills/balanced-coupling/SKILL.md) helps discovery, design and review assess shared knowledge, coordination cost and likelihood of change on demand. Significant designs name a change expected to stay local; review checks that expectation. [Evaluation cases](skills/balanced-coupling/evals/) cover both costly duplication and intentional sharing.
- `agents/explore.md` — read-only reconnaissance agent for codebase analysis and safe shell/file inspection.
- `agents/performance-reviewer.md` — reviews diffs for performance risks and optimization opportunities.
- `agents/production-readiness-reviewer.md` — reviews diffs for reliability and production safety risks.
- `agents/security-audit-reviewer.md` — applies focused, guidance-mode security review to diffs that affect a security boundary.
- `agents/test-reviewer.md` — reviews diffs for missing or weak test coverage.
- `agents/frontend-a11y-reviewer.md` — applies WCAG 2.2 AA accessibility review to browser-facing diffs.
- `commands/code-review.md` — run a code review workflow against current changes.
- `commands/pr-agent.md` — opt-in lightweight PR-Agent analysis, with validated
  review findings displayed locally in Difit. Defaults to `review`; also supports
  `describe`, `improve`, `ask`, comma-separated actions, and focus instructions.
  Examples: `/pr-agent`, `/pr-agent review --scope staged`,
  `/pr-agent review --base main focus on error handling`,
  `/pr-agent ask "What could break?"`, or `/pr-agent review,describe,improve`.
  Default scope includes staged, unstaged, and eligible untracked text; `--base`
  reviews committed HEAD against its merge base, and `--pr <GitHub URL>` reads
  the hosted PR diff using `gh`. Missing tools prompt for installation approval.
  Model credentials are configured separately from OpenCode provider sign-in.
  The helper runs against a saved patch in private temporary storage, disables
  external output sinks, inherited artifact ingestion, and LiteLLM callbacks and
  message logging. It never applies changes or publishes GitHub comments.
  Temporary storage must resolve outside every Git checkout; a repository-local
  `TMPDIR` is rejected before writing the patch or launching PR-Agent.
  A hosted model still receives diff content. Known secret-file names, binary
  files, metadata-only changes, symlinks among untracked files, and unsupported
  path encodings are excluded; this is not a comprehensive secret scanner.
  Non-UTF-8 bytes in snapshot command output, including filenames or file content,
  stop capture rather than silently changing the saved patch or comment paths.
  Outputs are patch-only Markdown, plus review JSON/candidates and an initially
  empty `comments.json` that the agent fills after checking findings. Logs and
  patches remain in the returned temporary directory; treat them as sensitive
  and remove them when no longer needed. Existing `/code-review` is unchanged.
- **Review reasoning** — specialist reviewers use their configured OpenAI models at `#xhigh` reasoning effort.
- `scripts/recommend-reviewers.mjs` — uses TypeSafe judgments over changed-file metadata to select read-only specialist reviewers for `/code-review`, including security and accessibility reviews. It falls back to the command's manual rules if `TYPESAFE_API_KEY` is unavailable.
- [difit](https://github.com/yoshiko-pg/difit) — local diff viewer for code review.
- [Diffity](https://github.com/kamranahmedse/diffity) — local diff viewer and agent review workflow.
- [hunk](https://hunk.dev) — review-first diff viewer for agent-authored changes.
- `.agents/skills/difit/` and `.agents/skills/difit-review/` — skills that ask for a code review through difit after changes, and show findings for a branch, commit, or GitHub PR diff as difit comments.

### TypeSafe reviewer selection

`/code-review` uses the [TypeSafe](https://typesafe.ai/) System One API to recommend the read-only specialist reviewers that match the current change. The implementation is `scripts/recommend-reviewers.mjs` and uses the `@typesafe-ai/sdk` package.

The reviewer-only selector now supports `off`, `jev` (the default), and an
offline-first `subq` adapter. See [provider setup and contracts](docs/reviewer-decision-providers.md)
and the [deterministic mocked comparison](docs/reviewer-provider-comparison.md).
No live SubQ transport or credential setup is included.

### TypeSafe agent/model routing

The optional `plugins/jev-routing.ts` hook uses Jev as a confidence-gated decision primitive for selecting the least powerful suitable route: `lean` for routine local work, `build` for implementation/debugging, and `plan` for architecture, review, planning, or ambiguity. Jev does not replace the coding-agent LLM; it only supplies a typed route judgment, while OpenCode retains control of session switching and all side effects.

Routing is disabled by default. Enable it explicitly for an OpenCode process with a
TypeSafe credential (then restart OpenCode):

```sh
export OPENCODE_JEV_ROUTING=1
export TYPESAFE_API_KEY="..."
```

The plugin prints a startup diagnostic containing the enabled state, the
`jev-route-policy-v1` revision, TypeSafe availability, and dry-run state. It
never prints the credential. Missing credentials keep routing disabled. Set
`OPENCODE_JEV_ROUTING_DRY_RUN=1` with routing enabled to emit decisions without
switching the primary or child session's agent or model. Dry-run still contacts
TypeSafe with the same minimized routing payload; it is not an offline mode.

Before calling TypeSafe, the hook reduces each nonempty prompt to a bounded
routing summary. The provider receives only:

- `requestKind: "nonempty"` and a `requestLengthBucket`: `short` (1–256 UTF-16
  code units), `medium` (257–2048), or `long` (2049+), using the untrimmed length.
- Optional current agent/model identifiers, only when present in the closed
  route table below. Custom identifiers stay local.
- `attachedFiles`, `attachedAgents`, and `attachedSkills` counts, rounded down
  and clamped to 0–100. Missing, non-numeric, and non-finite counts become zero;
  malformed non-object or array context becomes an empty context.
- The static route-selection policy and closed route question.

Raw prompt text, source code, paths, file contents, credentials, environment
values, model responses, arbitrary context, and prompt hashes are never included
in the outbound routing payload. Empty or non-string prompts make no provider
call. If summary construction fails, routing stays on the current agent/model
without contacting the provider. Tests use synthetic input and a fake provider.

This coarse summary cannot distinguish semantic intent or risk from prompt
wording. Jev must choose `current` when shape metadata is insufficient.
An agent attachment, the SDLC orchestrator, or a model already set on the
session bypasses the provider. OpenCode V2 does not distinguish the origin of
the session model in the prompt hook, so the router preserves any stored model.
The timeout is three seconds with no retries.

The policy is a closed route table in `scripts/route-agent.mjs`. Each route
binds a task class to an approved OpenCode agent, model, permission profile,
side-effect level, and current-session fallback. To add a route, update that
table and its focused tests, then verify the agent/model exists in
`opencode.jsonc`; approving a new model requires an explicit table entry and a
configuration review. Jev output is accepted only when its route is present in
that table.

If TypeSafe is unavailable, the request is ambiguous, or the chosen route lacks a valid probability or confidence above the thresholds, the current agent and model are preserved. Each decision emits a local, opt-in `routing.decision` provenance record containing bounded routing metadata only; prompts, files, credentials, and model responses are never recorded. Sink failures are swallowed so observability cannot change routing. The implementation is `scripts/route-agent.mjs` and `scripts/routing-provenance.mjs`, following TypeSafe's [intent-routing](https://docs.typesafe.ai/patterns/intent-routing.md) and [confidence-routing](https://docs.typesafe.ai/patterns/confidence-routing.md) guidance.

The provenance output is enabled with `OPENCODE_JEV_ROUTING=1` and is written through the plugin's local sink. Inspect the structured `routing.decision` entries in the OpenCode log; disable them by unsetting that variable. The versioned record supports session correlation, fallback debugging, and cost/latency and policy review without remote telemetry.

`/code-review` can use the router for working-tree reviews when file metadata may be sent to the provider. It adds the recommendations to the reviewers selected by the manual rules. The router evaluates six independent questions in one request:

- `architecture-boundary-reviewer` for public API, dependency, package, and layer changes.
- `performance-reviewer` for performance-sensitive paths.
- `production-readiness-reviewer` for persistence, external services, authentication, privacy, async work, deployment, and compatibility risks.
- `test-reviewer` for behavioral or test-quality changes.
- `security-audit-reviewer` for security boundaries and controls.
- `frontend-a11y-reviewer` for browser-facing interfaces and interactions.

You can inspect the routing result directly from a repository with changes:

```sh
node ~/.config/opencode/scripts/recommend-reviewers.mjs
```

### Routing provenance contract

When Jev routing is enabled, the optional local provenance sink receives a
privacy-preserving `RoutingProvenanceV1` record. It contains routing metadata,
never prompt text, attached file contents, credentials, or model responses.

```ts
export type RoutingProvenanceV1 = {
  version: 1;
  event: "routing.decision";
  sessionId: string;              // opaque, non-user-derived ID
  timestamp: string;              // ISO-8601 UTC
  source: "jev" | "fallback" | "explicit";
  currentAgent?: string;
  currentModel?: string;
  selectedRoute: string;
  selectedAgent?: string;
  selectedModel?: string;
  confidence?: number;            // 0..1
  probability?: number;            // 0..1
  latencyMs?: number;
  accepted: boolean;
  reason: string;
  fallback: boolean;
  explicitSelectionBypass: boolean;
  requestDigest?: string;         // bounded, one-way digest only
};
```

Example record:

```json
{
  "version": 1,
  "event": "routing.decision",
  "sessionId": "sess_opaque_01HXYZ",
  "timestamp": "2026-09-29T16:00:00.000Z",
  "source": "jev",
  "currentAgent": "lean",
  "currentModel": "openai/gpt-6.3-astra#high",
  "selectedRoute": "build",
  "selectedAgent": "build",
  "selectedModel": "openai/gpt-6.2-sol",
  "confidence": 0.9,
  "probability": 0.8,
  "latencyMs": 0,
  "accepted": true,
  "reason": "threshold-met",
  "fallback": false,
  "explicitSelectionBypass": false
}
```

Required fields are the version, event, opaque session ID, UTC timestamp,
source, selected route, acceptance, reason, fallback flag, and explicit-selection
bypass flag. Agent/model identifiers, confidence, probability, latency, and a
bounded one-way request digest are optional. Consumers must ignore unknown future
fields; the version changes only for breaking shape changes. Sink failures are
swallowed, and sink dispatch is not awaited, so provenance cannot change route
selection or block the routing path. The local sink is opt-in and can be
inspected or disabled with the routing configuration.

The script prints JSON. A `typesafe` source selects reviewers with a probability of at least `0.75` and also includes `uncertain` recommendations at or above `0.35`; because the reviewers are read-only, uncertain cases receive review rather than being skipped. A `fallback` result means TypeSafe was unavailable (for example, no API key); `/code-review` then uses its existing manual selection rules. A `none` result means no working-tree changes were found.

The router sends working-tree file statuses (including file paths), tracked diff statistics, and locally derived file-category counts to TypeSafe. It does not send raw diff content or credentials. File paths can contain sensitive identifiers; use this router only where that metadata may leave the machine.

To evaluate the existing selection policy, run `node scripts/baseline-reviewer-router.mjs` from this repository with `TYPESAFE_API_KEY` set. The [baseline report](docs/reviewer-router-baseline.md) records a labeled historical/synthetic snapshot, including per-reviewer misses, unnecessary selections, latency, usage, fallback frequency, and reproduction details. The [fixtures](tests/fixtures/reviewer-router-baseline.json) keep disputed labels visible and out of accuracy totals. Re-running the command calls TypeSafe again; review any fixture paths before using it with a different dataset.

## Code health

- `commands/audit.md` — audit-only pass over the whole codebase for simplifications to data structures, state, control flow, algorithms, and ownership. Writes one report to `.agents/docs/audits/<date>-completed.md`.
- `commands/perf-review.md` — read-only scan of the existing project for actionable performance issues, optionally limited to a focus area. Findings are returned in the response.
- `commands/halstead.md` — runs `scripts/halstead-analyzer.js` on changed files, a branch diff, a directory, or an explicit file list and summarizes the most complex files.
- `commands/learn.md` — extracts non-obvious learnings from a session into the nearest relevant `AGENTS.md`, with privacy, evidence, and trust checks before writing.
- `skills/codescene-mcp/` — Code Health review, regression handling, and a pre-finish safeguard for AI-modified code. `AGENTS.md` requires it for code changes; see the [CodeScene setup](docs/codescene-setup.md).

## Reference

- **`mdn`** (remote) — MDN Web Docs reference and browser compatibility data. `https://mcp.mdn.mozilla.net/`
- **`chrome-devtools`** (local) — Chrome automation and inspection. `--no-usage-statistics` turns off Google's usage statistics, and `--isolated` gives each run a temporary browser profile, so sign-ins do not persist between runs. `npx -y chrome-devtools-mcp@1.12.0`
- **`llm-core`** (local) — lints files with `eslint-plugin-llm-core` rules. `npx -y eslint-plugin-llm-core-mcp@0.33.0`
- **Optional repo tool: JSCPD** — duplicate-code detection for repositories where copy/paste logic is a real maintenance risk. Most useful as an optional input to `/code-review` and `architecture-reviewer` when a change adds or rewrites production logic across multiple files. Prefer its AI reporter for compact agent-facing output. Configure per repo with `.jscpd.json` when the team wants durable duplication checks.
- **Optional repo tool: Knip** — unused files, exports, and dependencies analysis for JavaScript/TypeScript repositories. Useful when a repo accumulates dead code or stale dependencies, especially after refactors. Configure per repo with `knip.json` or equivalent package config when the team wants repeatable cleanup checks.
- **Fallow** — its MCP server is configured but disabled by default. Enable it only in repositories where its dead-code analysis is needed.

## Verification

- `npm test -- [test files]` — clears repository-local Git environment variables before loading tests so hook-invoked fixtures do not inherit the committing repository’s Git context. Use this entry point rather than raw `node --test` when running from a Git hook.
- `npm run ubs` — checks the Node.js/npm toolchain first, then TypeScript, ESLint, Markdown, workflow action pins, and tests; stops at the first failure with a stage-specific `UBS_RESULT` record.
- [Local tool observations](docs/tool-observation.md) — opt-in, metadata-only OTLP capture of tool failures, durations and repeated calls; local Collector setup and diagnostic walkthrough.
- `plugins/tool-observation.ts` — the opt-in capture behind the observations above. Enable it with `OPENCODE_TOOL_OBSERVATION=1`.
- [Promptfoo failure-reporting walkthrough](docs/promptfoo-failure-reporting.md) — one synthetic failed-test case, offline teaching examples, and optional model/judge runs.
- [Learn prompt benchmark](evals/learn/README.md#compare-prompt-versions) — compare a baseline revision against the working-copy prompt on ten fixed cases with one explicitly configured model.
- `skills/promptfoo-provider-setup/`, `skills/promptfoo-evals/`, `skills/promptfoo-redteam-setup/`, and `skills/promptfoo-redteam-run/` — Promptfoo skills by stage: connect a target, write and run non-redteam evals, plan a redteam scan, and run or inspect one. Each names the next skill to use.
- `.github/workflows/ci.yml` — continuously runs `npm run lint:md`, `npm run typecheck`, `npm run lint`, and `npm test` on pushes and pull requests.
- `commands/verify.md` — verify completed work against rubric and source of truth. Saved artifacts live under the `.agents/docs/verification/` directory.
- `agents/change-verifier.md` — change-local verification writer for OpenSpec changes. Persists `verification.md` as the human review surface before archive decisions.
- [Verification guidance](.agents/docs/verification/README.md) defines the `/verify` rubric, evidence requirements, and report naming. OpenSpec reports follow the change-verifier contract instead.

## Security

- [Docker Sandboxes](docs/docker-sandboxes.md) — run OpenCode in an isolated microVM with `scripts/opencode-sbx.mjs`. The guide covers setup, usage, and the security model.
- `plugins/safety.ts` — redacts common secrets in returned text and retained artifacts, truncates oversized text blocks independently while preserving file blocks and result metadata, aborts repetitive tool loops, and enforces extra read-only guardrails for the `explore` agent. Restart OpenCode after updating the plugin.
- **MCP pins** — servers launched by `npx` pin exact versions, and the SonarQube image is pinned by digest; `tests/opencode-mcp.test.mjs` enforces this. Local servers inherit OpenCode's environment, so review a release before changing its pin.
- `plugins/sonarqube-mcp.ts` — enables `sonarqube` only where `sonar-project.properties` sets `sonar.host.url`, and maps that host's locally resolved address into the container with `--add-host`.
- `skills/security-audit/` — vendored [security-audit](https://github.com/pertrai1/security-audit-skill) skill. Run `/security-audit [scope]` to load it and start a full audit. Full-audit artifacts default to `.agents/docs/security-audits/<repo-name>/run-<N>` in this configuration directory; generated runs are intentionally ignored by Git.

## Accessibility

- `skills/frontend-a11y/` — vendored WCAG 2.2 AA guidance from [A11Y.md](https://github.com/fecarrico/A11Y.md). It loads for frontend work; run `/a11y [scope]` for an explicit implementation or audit workflow.

## Workflow

- `plugins/rtk.ts` — [RTK](https://github.com/rtk-ai/rtk) command rewriting for token savings. Install the RTK binary; this checkout supplies the [OpenCode integration](RTK.md). Track savings with `rtk gain`.
- `plugins/herdr-agent-state.js` — herdr agent-state integration. Managed by herdr; reinstalling overwrites it.
- `plugins/atuin.ts` — already included in this global configuration and automatically discovered from `~/.config/opencode/plugins/`. When the `atuin` executable is on OpenCode's PATH, it records shell commands and their working directories in Atuin history with author `opencode`. `atuin hook install opencode` can replace the managed adapter with Atuin’s bundled plugin; use the repository copy for this setup. See [plugin discovery](https://opencode.ai/v2/docs/plugins/#discover).

  If the installer already replaced the adapter, first identify whether the installed path is this tracked checkout file (or a symlink to it) or a separate copy. Back up the installed file and any local edits before recovery. For a checkout or symlink, inspect `git diff HEAD -- plugins/atuin.ts` and reconcile the file with the reviewed repository version before updating; do not discard local edits to unblock a pull. For a separate installed copy, compare it with the reviewed checkout adapter and preserve intentional local changes when updating the copy. Restart OpenCode after recovery; restarting alone does not restore the file.

- `skills/harness-maintenance/` — rules for changing this repository's agents, commands, plugins, skills, MCP setup, permissions, models, routing, or workflow gates. `AGENTS.md` loads in every project, so it only points to this skill instead of carrying those rules everywhere; `tests/agents-context.test.mjs` checks the pointer and that the rules are not duplicated.
- `agents/prompt-agent.md` — refines, debugs, and critiques agent prompts, commands, workflows, handoffs, and orchestration rules. It does not modify files unless asked.
- `.agents/skills/debug-like-expert/` — deep-analysis debugging mode with evidence gathering and hypothesis testing, for when standard troubleshooting has failed.
- **Commit policy** — commit only when explicitly requested. When committing, prefer small atomic commits. For behavior-changing work, commit after REFACTOR and final verification, not after GREEN.

### Default agents

- `lean` (inline in `opencode.jsonc`) — reduced first-call context while allowing clarification questions, specialist subagent delegation, and direct web search/fetch. Selected MCP tools remain denied for this agent.
- Lean denies the whole `mdn` and `llm-core` servers with `mdn_*` and `llm-core_*`, so tools those servers add later stay denied. Server names keep their hyphens. Context7 remains available, and these agent-local rules do not restrict `build` or `plan`. A dormant `agentmemory_*` rule covers matching tools registered by other configuration sources; it does not enable those tools. Restart OpenCode after changing agent permissions.

### Developer tools

- [GitHub CLI (`gh`)](https://cli.github.com/) — GitHub operations from the terminal.
- [gh-dash](https://github.com/dlvhdr/gh-dash) — terminal dashboard for GitHub pull requests and issues.
- [RTK](https://github.com/rtk-ai/rtk) — token-saving command proxy for terminal workflows.
- [lazygit](https://github.com/jesseduffield/lazygit) - simple terminal UI for git commands.
- [lazydocker](https://github.com/jesseduffield/lazydocker) - The lazier way to manage everything docker.

### Web research

`opencode.jsonc` owns search-provider selection and `lean`'s web permissions.
`websearch.provider: "random"` selects an available provider and retains it for
the session; HTTP 429 triggers a retry with another available provider. Connect
a provider through `/connect` when needed. See the
[V2 websearch guide](https://opencode.ai/v2/docs/websearch).

Use `websearch` for general discovery and `webfetch` to read a relevant primary
source. Context7 remains the library-documentation route. If search is
unavailable, the agent reports the observed limitation and can inspect a supplied
URL or ask for a provider connection; it must not describe that fallback as a
completed search. `AGENTS.md` defines this reporting behavior. Reload configuration
with `/reload` after changing these settings.

### Type-Driven TDD Pipeline

Separated-agent implementation flow (types → RED → GREEN), modeled on the cg-agent-flow OpenSpec pipeline. `sdlc-orchestrator` delegates behavioral implementation to this flow; it is not the only workflow entrypoint. The test author does not see the implementation plan, and the implementer cannot edit tests or the type contract. This separation reduces confirmation bias.

Run it with `/apply <change or task description>` (`commands/apply.md`).

| Phase | Agent | Model | Can edit | Mechanically blocked from |
| --- | --- | --- | --- | --- |
| 0 — Contract | `agents/type-author.md` | gpt-6.2-sol#xhigh | dedicated contract files (`*.d.ts`, `types.ts`, `types/`, `contracts.py`, `types.py`, `*.pyi`) | test files |
| 1 — RED | `agents/test-author.md` | gpt-6.2-sol#high | test files only | implementation files and `tasks.md` |
| 2 — GREEN | `agents/implementer.md` | gpt-6.2-sol#medium | implementation/config/docs, but not contract or test files | test files and contract files |
| Orchestration | `agents/tdd-orchestrator.md` | gpt-6.2-sol#xhigh | `progress.md` + `intent.md` only | all code; can only task the three agents above |

Model philosophy: specs, architecture, contracts, orchestration, verification, and specialist reviews use `#xhigh` reasoning. Test authoring uses `#high`; implementation uses `#medium`, pinned by the contract, failing test, compiler, and checksums. If the implementer starts burning self-correction retries, bump its reasoning effort up.

How enforcement works:

- **Permission globs** — each agent's `edit` permission scopes its lane; violations are blocked by opencode, not by prompt discipline. The graph server's `apply_refactor_tool` writes files outside these globs, so a global rule denies it to every agent except `build`.
- **Scoped reads and shell** — the test-author only gets contract/test file reads plus sanitized spec excerpts in its handoff, and the pipeline agents can only run narrow verification commands.
- **Checksum verification** — the orchestrator hashes contract files after Phase 0 and test files after Phase 1, and rejects Phase 2 work if either changed.
- **Independent verification** — the orchestrator re-runs typecheck and tests itself between phases; agent reports are claims, not evidence.
- **RED integrity gate** — the orchestrator checks that RED touched only the test surface, records observed failing-test evidence before implementation, and rejects retrofitted cycles.
- **Test-quality gate** — before GREEN, the orchestrator checks that the RED test targets observable behavior, uses strong assertions, avoids implementation mirroring, and covers relevant edge/error cases.
- **Contract confirmation gate** — complex new contracts can require user confirmation before RED proceeds.
- **Self-correction loop** — up to 3 retries per phase with failure evidence, then hard stop and escalate to the human.
- **Disagreement protocol** — an agent that disputes a test or type escalates to the orchestrator, which routes the fix to the owning agent.

Task classification: behavioral code gets the full pipeline; type/schema-only tasks go to `type-author` alone (the compiler verifies); config/docs/trivial changes go straight to `implementer` in direct-task mode with explicit acceptance criteria and verification commands.

Language support: the orchestrator detects the type checker at intake: TypeScript (`tsc --noEmit`), Python (`mypy`/`pyright`), JS with `checkJs` (`tsc --checkJs`), and passes the verifier command in handoffs. Contracts are declarations only in dedicated files (no stubs), so the implementer never edits them. Public contracts prefer explicit domain/input/output/error types over loose signatures. **Projects with no viable type checker (plain JS) skip Phase 0** and switch to explicit `no-contract mode`, recorded in `progress.md` with the public API source of truth used for RED/GREEN.

## OpenSpec SDLC Workflow

The top-level OpenSpec workflow is owned by `agents/sdlc-orchestrator.md`.

- OpenSpec owns the lifecycle skills. For one shared installation and a separate planning store, see [OpenSpec across repositories](docs/required-skills.md#optional-use-openspec-across-repositories). This checkout maintains the orchestrator and its three phase contracts, not legacy `opsx-*` wrappers.
- The orchestrator owns store selection, change selection, target-repository evidence gathering, planning routing, delegated delivery, verification routing, sync decisions, task-completion authority, human approval, and archive readiness.
- Behavioral implementation is delegated to `tdd-orchestrator`; planning and lifecycle decisions stay with `sdlc-orchestrator`.
- `tdd-orchestrator` uses `mode: all` to support direct `/apply` entry and SDLC delegation. `experimental.subagent_depth: 2` permits SDLC → TDD → worker launches; TDD retains its three-worker allowlist. Restart OpenCode after changing these settings.
- OpenSpec verification is persisted in change-local `verification.md` and used as the canonical human review surface before archive.
- `skills/sdlc-discovery/`, `skills/sdlc-delivery/`, and `skills/sdlc-closure/` — the SDLC orchestrator's phase contracts. The orchestrator loads one through the skill tool when it enters that phase, so the others stay out of context. Store selection, task completion authority, and a short list of every-phase rules stay in [the agent definition](agents/sdlc-orchestrator.md); each of those rules is copied word for word from its phase skill, and `tests/sdlc-context.test.mjs` fails if the copies drift. Restart OpenCode after changing them.
- `agents/sdlc-orchestrator.md` — primary OpenSpec workflow owner for change selection, lifecycle routing, delegated planning, verification, sync decisions, human approval, and archive gating.
- `agents/proposal-author.md`, `agents/spec-author.md`, `agents/design-author.md`, `agents/task-planner.md` — planning authors with artifact-scoped write access.
- `agents/spec-syncer.md` — merges change-local delta specs into `openspec/specs/**` after orchestrator gating.

Context artifacts: `progress.md` (running conventions and decisions, read on every handoff) and `intent.md` (implementation decisions, full for TDD tasks, lite for simple ones).

### Verification across target projects

The [shared evidence protocol](docs/agents/verification-evidence.md) is loaded by
the global `opencode.jsonc` instructions in every target project, including
ordinary lean/build work, direct `/apply`, and OpenSpec delivery. It adds claim,
command/output, limitation, and human-decision evidence to the existing handoffs
and verification reports. Target instructions and toolchains select the checks;
projects do not need this repository's npm scripts, OpenSpec, or copied templates.
Small non-behavioral tasks keep their lightweight route.

Verification checks conformance to requirements; validation checks that the
behavior solves the intended problem. The existing TDD test-quality gate and
specialist reviews challenge both with meaningful negative cases. Human review
focuses on consequential decisions, assumptions, changed defaults, and gaps using
the existing risk rubric. Restricted roles report unsupported commands or contract
layouts instead of weakening permissions or claiming a pass.

Install the updated configuration and `docs/agents` files together, then restart
OpenCode. No target-repository file is automatically changed. See the
[offline scenarios and verification limits](evals/project-verification/README.md);
deterministic checks do not prove live agent compliance.

## Replicating this setup

Install the required skills (`frontend-a11y`, `codescene-mcp`, and its dependency `modern-web-guidance`) on each computer with the
[shared skill installer](docs/required-skills.md). Keeping `.agents` in this
configuration checkout alone does not install skills into other projects.

1. `opencode auth login` / `/connect` → OpenAI and paste an API key (or set `OPENAI_API_KEY`)
2. Install RTK on OpenCode's `PATH`; check that `rtk hook opencode --help` works.
3. `uv tool install code-review-graph` for the CLI used by the graph MCP server and plugin, both already configured here. Do not run `code-review-graph install --platform opencode` in this checkout; it would write to `opencode.jsonc` and append its own instructions to `AGENTS.md`.
4. herdr install for agent-state reporting
