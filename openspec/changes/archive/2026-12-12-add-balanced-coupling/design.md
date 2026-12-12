# Design

## Context

The broad architecture reviewer handles design fitness and drift. The boundary and test reviewers only examine a change. The design author can edit only `design.md`. See the proposal for motivation.

## Goals / Non-Goals

Give these roles a common vocabulary without turning discovery into a mandatory questionnaire or adding a review gate, a competing report format or a new agent.

## Decisions

- Keep the model and examples in one original `balanced-coupling` skill. Reference its ID conditionally from consumers instead of putting a rubric in global instructions. The skill owns reasoning; callers own scope, permissions and output.
- Route `/modularity-review` directly to the read-only architecture reviewer. Use its existing post-implementation mode with a dedicated scope and response for this command, rather than changing `/code-review` selection or requiring a diff.
- Put a plausible change and its expected edit boundary in existing design decisions. Compare with actual consumers during review. Discovery asks for facts only when an answer would affect a boundary; test review asks for observable consequences rather than prescribing internals.
- Keep command routing and permission checks deterministic. Use paired examples to assess judgment separately: a changing rule across releases and intentional co-evolution with noisy commit history.

## Risks / Trade-offs

- Overconfident volatility estimates → label unknowns, distinguish business changes from implementation activity and cite evidence.
- Unnecessary abstractions → compare keeping behavior together against narrowing a contract, including the cost of each.
- Scope drift → preserve diff-only roles and return coverage limits from the standalone command. A missing skill is a reported gap.

## Migration Plan

Distribute the skill, prompts and command together. To roll back, remove the command and skill references with the skill; no repository data migration is involved.
