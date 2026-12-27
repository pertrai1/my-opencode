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
event IDs and free text are not retained. Shared nonempty redaction tokens can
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
selected export inputs locally, then decide whether to pilot on opt-in input.
