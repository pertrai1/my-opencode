---
description: Create or resume a tracker-neutral durable work item for a user request.
agent: sdlc-orchestrator
---

Use the tracker-neutral work-item intake workflow in the target repository.

Intake arguments: $ARGUMENTS

## Resume an existing work item

Treat `resume <work-id>` as the explicit resume form of `/intake`. Handle a
leading `resume` before classifying a new request. If the ID is missing or
ambiguous, ask for one full ID (use `work-item.mjs list` if helpful). If lookup
fails or the checkpoint is missing or unreadable, report the problem. Do not
fall through to creation.

```sh
node ~/.config/opencode/scripts/work-item.mjs resume <work-id>
```

The result is intake metadata only. Read `.agents/work/<work-id>/progress.md`
and reconstruct the session checklist from it. Return the existing ID, record
path, current execution state, blockers, and next action from the checkpoint,
not the original intake `nextAction`.

## Create a new work item

1. Classify the request as `feature`, `defect`, `brainstorm`, `chore`, `investigation`, `operational`, or `other`.
2. Identify concise acceptance criteria, initial risk, and the likely route. Do not invent product decisions that require the user.
3. Create the durable local record with:

```sh
node ~/.config/opencode/scripts/work-item.mjs create --request "<request>" --type <type> --risk <risk> --route <route>
```

1. Include repeated `--acceptance "..."` arguments when acceptance criteria are already clear.
2. Return the generated work ID, record path, classification, next action, and any unresolved questions.

GitHub, Jira, Linear, or another tracker may be linked later. Do not require an external tracker for intake.
