# Improve discovery: triage synthetic session evidence

First discovery slice for [#131](https://github.com/pertrai1/my-opencode/issues/131).
These are normalized test records, not native OpenCode logs. The graph events are
ordered observations available before a handoff. No session parser or agent runs.

## Triage

- **Wrong three-dot base.** The handoff used `result-1` from `call-1`, which invoked
  `detect_changes_tool` with the branch tip rather than the recorded merge base.
  The changed-file list is identical in the correct-base control. In this
  synthetic project there is one observed example, not evidence of recurrence.
  Recommend correcting the tool argument and testing it with the matched control,
  not adding a new skill: the existing [review guidance](../../docs/agents/review-risk.md)
  already states the rule. Direct comparisons correctly use the recorded base.
- **Accepted route, application unverified.** One synthetic `decision-1` records
  acceptance but no prompt-correlated result. The [routing plugin](../../plugins/jev-routing.ts)
  logs the decision before applying it. Recommend no patch. A later observation
  from the same session is not enough; check the outcome for the same attempt.
  The offline case requires an actual accepted decision. A missing or rejected
  decision does not satisfy that case. Outcome matching is not modeled here.

A recommendation should name the symptom, observed count and scope, local
evidence reference, smallest action (including none), and the test that could
change the decision. Missing evidence is not proof of incorrect behavior.
Duplicate cited call or result IDs leave the linkage unverified; order does not
resolve the ambiguity.

## Selected evidence boundary

For these synthetic normalized records, compare exact tool arguments and result
linkage locally before projecting a verdict. Serializing the local
`projectEvidence(trace)` result produces only
`{"verdict":"wrong-base"}` (or another classifier result); paths, revisions,
event IDs and free text are not retained. For coverage fixtures, the projection adds only
a second categorical `coverage` verdict. Shared nonempty redaction tokens can
manufacture equality, including between different checkout roots or result HEADs.
Missing or ambiguous evidence stays unverified. This projection is not a native
OpenCode export reader, a recurrence count, or proof a real export contains the
required fields. The assertion grades the local projection, not Echo's output:
Echo returns the expected fixture label. This does not verify provider output,
transport, or logs.

## Structured tool-state discovery

The additional synthetic fixtures use selected fields of the OpenCode
[v2.5.1 message schema](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/session-message.ts)
and [reducer](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/message-updater.ts).
The fixture version, selected session/call IDs, comparison and checkout scope
are external test inputs, not native export fields. For a selected tool part,
require unique identities, explicit local execution (`executed: false`),
completed state, ordered dispatch/completion times, exact arguments and one
matching structured text result. The flag describes provider-owned execution,
not whether the local call ran. Unknown versions and missing evidence are
unverified. The error case retains the same input and result text; completion
status, not displayed text, distinguishes it from the successful control.

`observed-correct-base` and `observed-wrong-base` refer only to a synthetic
completed observation. Handoff availability and use remain unverified; a
settled message does not timestamp each text part. No handoff receipt is
synthesized. The [transfer implementation](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/transfer.ts)
can omit unsettled assistant messages; sanitized and Markdown-only exports
need not preserve sufficient evidence. No native export was obtained or parsed,
and the selected fields do not establish real export completeness.

## Direct graph tool discovery

A separate synthetic case set pins OpenCode 2.5.1 and Code Review Graph
2.4.0.1 as fixture versions, not installed-version claims. OpenCode
[prefixes direct MCP tools](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/mcp.ts#L20-L26);
the configured non-Code-Mode explore server exposes exactly
`code-review-graph-explore_detect_changes_tool`. A matching suffix from another
server and an `execute` wrapper do not prove that direct invocation.

The [standard changed-file result](https://github.com/tirth8205/code-review-graph/blob/v2.4.0.1/code_review_graph/tools/review.py#L1312-L1330)
carries an application status, not a top-level HEAD.
[Optional graph provenance](https://github.com/tirth8205/code-review-graph/blob/v2.4.0.1/code_review_graph/tools/_common.py#L110-L137)
supplies the live `head_sha`, `built_at_sha` and `head_matches_build`.
These cases model a single JSON text block retained by
[OpenCode](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/mcp.ts#L119-L151)
from a [FastMCP dict result](https://github.com/PrefectHQ/fastmcp/blob/v3.4.10/fastmcp_slim/fastmcp/tools/base.py#L308-L370). The fixture does not claim that all server
versions or export modes emit this shape. Local completion with an application
error, missing or stale provenance, and the no-change response (which omits
`changed_files`) stay unverified. An explicit file list bypasses Git change
discovery and is unverified in this slice. Equal file lists do not establish the
correct base: the matched pair changes only the submitted base argument.

This checks a synthetic completed observation and the submitted argument, not
the server's resolved comparison, working-tree freshness, export completeness,
or handoff use. No native export, graph server, or model is used in the eval.

## Independent Git path coverage

The coverage cases keep the direct invocation verdict separate from the changed-file
list. The synthetic clean comparison is scoped to one repository, checkout, base
and HEAD. A disposable Git comparison captured a single `R100` name-status record
with the old and new paths (name-only listed just the destination). The fixture
uses that ordered record as independent evidence; the tool replies are synthetic.
The ordinary modified-file control is synthetic as well.

The pinned
[Git decoder](https://github.com/tirth8205/code-review-graph/blob/e44a4ac48cf35e18bf71fc1efb2837f675b182e5/code_review_graph/incremental.py)
preserves record order, including the old endpoint before the new one.
The [standard response](https://github.com/tirth8205/code-review-graph/blob/e44a4ac48cf35e18bf71fc1efb2837f675b182e5/code_review_graph/tools/review.py)
caps changed files at the lesser of the submitted `max_results` (default 25)
and 200. A full unique set is complete even when other lists are truncated.
A shorter list is partial only if the count, cap, truncation flag and known prefix
agree; an unexplained omission, duplicate or different witness is unverified.
No general Git decoder, dirty checkout reconciliation or server-resolved-base
proof is modeled. Handoff use remains unverified.

## Recommendation report discovery

Twenty cases also check a local report for a **single** selected synthetic
receipt. The report records a symptom category, observed count (zero or one),
local evidence reference, project scope, proposed action, and next test.
Recurrence stays `not-assessed`; no report promotes a change to shared config.
The reference is the verified handoff result ID, selected completed call ID, or
unique accepted routing decision ID. Missing or ambiguous linkage carries no
reference and does not count as an observed symptom.

| Evidence | Action | Next test |
| --- | --- | --- |
| Wrong submitted base (verified link or completed observation) | Correct tool argument | Matched base control |
| Matching base | No change to base | Matched base control |
| Identified accepted route, outcome unknown | No change | Same-attempt outcome |
| Missing or ambiguous evidence | No change | Recover linked evidence |
| No accepted route | No change | None |

A completed call alone does not establish use in a handoff; the symptom
distinguishes those cases. A matching base does not establish path coverage
or review correctness. These categories address only base and routing evidence;
choices among new commands, skills, guidance, and setup remain for a later
recurrence or report-design slice. The wrong-base action means proposing a tool
argument correction where the existing guidance already applies, not editing
instructions or executing a patch.

Only the local report contains a local reference; the separate evidence
projection remains categorical. The assertion checks the full expected report
from the actual synthetic trace, not the provider's output. Mapping key order
does not affect the result. No export, raw log,
session scan, or shared promotion is performed. Other cases retain their
existing evidence assertions and do not assert a recommendation.

## Selected history sources (OpenCode 2.7.0 / CASS 0.12.0)

Prefer an explicitly selected native JSON export for exact call evidence. Use
CASS only as an optional local locator when an eligible index already exists;
do not install, migrate, or build an index to perform discovery.

| Source and evidence level | Exact tool arguments | Linked result / execution state | Session boundary |
| --- | --- | --- | --- |
| OpenCode 2.7.0 native export, actual synthetic transfer | Preserved | Both preserved, under the same tool part | Explicit selected session only; child export retains parent reference |
| OpenCode 2.7.0 sanitized export, actual synthetic transfer | Exact input not retained | Exact result content not retained; tool identity and state remain | Explicit selected session only |
| CASS 0.12.0 normalized ingestion, source only | Structured call ID and arguments retained | Generic output/error text is separate; no per-call result or execution state in normalized invocation | Message/session metadata retained; root/child behavior version-dependent |
| CASS 0.12.0 archive-backed `view --json`, source only | Not exposed as structured invocation fields | Flattened message content; no structured link or state | Explicit archive conversation ID/source/path selectors matter |

The native result is a transfer of **invented, settled** records; it is not evidence
that Graph ran, that real history is complete, or that the user's installed version
behaves identically. Import and export both filter unsettled messages, so a transfer
round trip cannot isolate the exporter's omission of an unfinished assistant turn.
The [v2.7.0 transfer service](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/session/transfer.ts)
shows the filter and sanitizer. Redaction can preserve identity while losing the
base and outcome required to grade the invocation. Distinct placeholders do not
recover those values. The probe is a retention check for selected session IDs and
completed tool parts, not a workspace-boundary or safe-to-share test. It verifies
the specific completed synthetic input and text-result redaction markers, not
that all sensitive fields are absent. For example, the tagged sanitizer spreads
structured error objects in some branches; the
[error schema](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/schema/src/session-error.ts)
allows free-text messages and response bodies. Never upload a native or sanitized
export; compare exact evidence locally and separately validate a strictly
allowlisted outgoing summary before any authorized model call or sharing.

The [CASS normalized connector](https://github.com/Dicklesworthstone/franken_agent_detection/blob/bb07e086d7c1f73335e74798004ab1df92836733/src/connectors/opencode.rs#L1668-L1757),
pinned by the [0.12.0 lockfile](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/Cargo.lock#L1749-L1752),
extracts calls separately from generic output text. If two calls have different
bases and identical visible file lists, moving an output between those calls need
not change the flattened text plus invocation records. Do not infer linkage from
adjacency. The [archive projection](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/src/lib.rs#L111385-L111403)
emits role/content and optional time/author; the
[archive serializer](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/src/lib.rs#L111696-L111714)
uses it. A different surface that proves the exact linkage can be evaluated on its
own merits. [CASS #613](https://github.com/Dicklesworthstone/coding_agent_session_search/issues/613)
describes a root/child filtering fix on upstream main, not a verified feature
of released 0.12.0 or an installed local CLI.

### Optional CASS locator preflight (not executed)

Ordinary search can maintain a stale archive. The pinned [0.12.0 search flags](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/README.md#L1733-L1751)
document `search --no-maintenance` as strict read-only retrieval. Check installed
version and help first without reading history; require an eligible existing local
archive and an unambiguous, explicitly selected session handle and workspace.
Use bounded lexical search with `--mode lexical`, `--no-maintenance`,
`--source local`, `--agent opencode`, `--workspace`, `--robot --robot-meta`
and `--sessions-from`, plus a query, nonzero timeout, result limit and minimal
fields. The pinned [session-path contract](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/README.md#L1591-L1608)
takes a file containing one selected source path, or stdin with `-`, not a
session ID as the flag value. A shared database path is not a unique session
selector; if the path cannot be mapped unambiguously to the selected session,
stop rather than searching broadly.

Inspect the local [robot receipt](https://github.com/Dicklesworthstone/coding_agent_session_search/blob/v0.12.0/docs/ROBOT_MODE.md#L53-L65):
match `_meta.effective.db_path` and `_meta.effective.filters` to the intended
archive, local source, OpenCode agent, workspace and single path. Verify
`_meta.search_mode`, `_meta.state`, `_meta.index_freshness`, completeness and
`budget.timed_out: false`; treat a stale `_warning` or reported incomplete
search as unverified. Confirm hit identities match the selected session, not
just the requested filter or preset field name. Exit 0 with empty hits and `budget.timed_out: true`
is unverified, not a completed no-match. Even a verified empty response means
only no match in that completed bounded search, not no historical evidence.

Stop on unsupported filters, ambiguous identities, stale/unready archive,
missing receipt fields, or incomplete/timed-out results. Do not drop constraints,
install, migrate, refresh, repair, or broaden access. Keep paths and receipt
content local; a verified hit locates evidence, not exact call/result linkage.
No installed version, eligible archive, or locator runtime was checked here.

### Reproduce the native comparison

This optional standalone probe needs Python 3 and an existing verified upstream
OpenCode 2.7.0 executable. It downloads nothing and does not run as part of CI.
Do not point it at an untrusted executable. The tested artifact was the official
[Linux x64 glibc release](https://github.com/anomalyco/opencode/releases/tag/v2.7.0)
(`opencode-linux-x64.tar.gz`, SHA-256
`da3079ad0a80fa2c4c751ac5a14e1d6f7877f2529cbc417a039fe563e7171c60`).
The archive digest was checked before extraction and execution.

```sh
python3 evals/improve-discovery/native-transfer-probe.py --self-test
python3 evals/improve-discovery/native-transfer-probe.py /path/to/verified/opencode
```

The probe uses a fresh temporary fixture project, HOME and all four XDG roots,
a checked file-backed database path, and a private server for each transfer.
Only its own synthetic fixture files are imported; it makes no agent/model call
and prints categorical outcomes, not transcripts. The import check requires the
fresh expected ID in stdout because the
[CLI import conflict branch](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/cli/src/commands/handlers/session/import.ts)
can return normally after a 409.

On 2026-12-31 the exact release passed two independent disposable round trips
(Python 3.12.16, Linux x64/glibc 2.41). In the final probe:

- Both imports confirmed the exact new session IDs.
- Baseline: both sanitized exports failed exact argument and linked-result
  retention, while scoped identity/state controls passed.
- Candidate source: both unsanitized native exports retained exact arguments,
  linked results, scoped identity/state and parent relationship; neither exported
  the other session's message.
- Four of four expected retention outcomes passed; no model, Graph, personal
  history, or CASS CLI/index was run.

The `--self-test` regression checks a frozen partial-retention mutant (base and
original output remain, but another input key is removed and a result appended),
a fully masked positive, and an exact native control. The previous difference-only
grade falsely accepted the mutant (2/3 controls); the marker check rejects it
(3/3). These are local synthetic predicate controls, not a real privacy incident.
On 2027-01-01 the verified 2.7.0 release passed the strengthened isolated
probe: both sanitized completed-tool inputs and text results matched the exact
message-ID-derived masks (2/2), both native controls preserved exact fields
(2/2), and all four selected-session identity/state checks passed. No real-history
redaction or disclosure was tested.

This is source selection evidence, not an agent improvement score. Real selected
history and an eligible CASS comparison remain unverified. Never widen access
when a session or index is unavailable; keep the result unverified.

## Run offline

From the repository root with its pinned dependencies installed:

```sh
PROMPTFOO_DISABLE_TELEMETRY=1 PROMPTFOO_DISABLE_UPDATE=1 PROMPTFOO_CONFIG_DIR=.promptfoo \
  node --require ./evals/failure-reporting/offline.js \
  ./node_modules/promptfoo/dist/src/entrypoint.js eval \
  -c evals/improve-discovery/promptfooconfig.yaml \
  --no-cache --no-write --no-share --no-progress-bar
```

Passing means the classifier recognized the expected result, not that the
recorded behavior was correct. Echo replays fixed inputs without a model or paid
calls. There is no live-agent baseline. Next slices: evaluate explicitly
real selected export inputs and distinct-session recurrence locally, then decide
whether to pilot on opt-in input.
