---
description: Create or resume a tracker-neutral durable work item for a user request.
agent: sdlc-orchestrator
---

Use the tracker-neutral work-item intake workflow. Resolve the absolute
`<target-root>` of the selected target checkout, not the harness directory or
the current package subdirectory. If the target is unclear, ask before
continuing. Use that same root for all work-item commands and checkpoint reads.

Intake arguments: $ARGUMENTS

## Resume an existing work item

Treat `resume <work-id>` as the explicit resume form of `/intake`. Only
bare `resume` or `resume` followed by a `wi-`-prefixed token enters this path.
For example, `resume button fails to enable playback` is a new request.

For a missing ID, ask for one full ID (use `work-item.mjs list --root
"<target-root>"` if helpful). Require exactly one valid ID for lookup. If the
ID is malformed, lookup fails, or the checkpoint is missing or unreadable,
report the problem. Do not fall through to creation.

```sh
node ~/.config/opencode/scripts/work-item.mjs resume <work-id> --root "<target-root>"
```

The result is intake metadata only. Read
`<target-root>/.agents/work/<work-id>/progress.md`
and reconstruct the session checklist from it. Return the existing ID, record
path, current execution state, blockers, and next action from the checkpoint,
not the original intake `nextAction`.

## Create a new work item

1. Classify the request as `feature`, `defect`, `brainstorm`, `chore`, `investigation`, `operational`, or `other`.
2. Identify concise acceptance criteria, initial risk, and the likely route. Do not invent product decisions that require the user.
3. Create the durable local record with:

```sh
node ~/.config/opencode/scripts/work-item.mjs create --root "<target-root>" --request "<request>" --type <type> --risk <risk> --route <route>
```

Pass the request as one shell-quoted literal argument.

1. Include repeated `--acceptance "..."` arguments when acceptance criteria are already clear.
2. Return the generated work ID, record path, classification, next action, and any unresolved questions.

GitHub, Jira, Linear, or another tracker may be linked later. Do not require an external tracker for intake.
