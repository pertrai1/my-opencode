# Proposal

## Why

An import review can miss a policy implemented independently by two services. Designers and reviewers need a way to tell when a change would force costly coordination and when keeping related behavior together is appropriate.

## What Changes

- Add original, attributed Balanced Coupling guidance available on demand.
- Add a read-only `/modularity-review [focus]` for existing systems, even without a diff.
- Connect design assumptions about which changes should stay local to architecture review, discovery questions and focused test feedback.
- Exercise the guidance against both costly and acceptable dependencies.

## Capabilities

### New Capabilities

- `modularity-assessment`: Evidence-based analysis of shared knowledge, change cost and expected evolution across architectural boundaries.

### Modified Capabilities

None.

## Impact

The global OpenCode skill, command and existing agent prompts affect target repositories. Reviewer selection, permissions, risk scoring, implementation handoffs and OpenSpec lifecycle authority stay with their existing owners. No new runtime dependency.
