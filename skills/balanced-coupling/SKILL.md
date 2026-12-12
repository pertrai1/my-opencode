---
name: balanced-coupling
description: >-
  Assess modularity when designing or reviewing a significant boundary, deciding
  whether to split or merge components, or investigating why a change spreads
  across teams, releases or modules. Use for /modularity-review and questions
  about duplicated policy or leaking implementation details. Skip routine local
  edits and unrelated reviews.
---

# Balanced coupling

Use [Vlad Khononov's Balanced Coupling model](https://coupling.dev/) to answer
one practical question: **if this decision changes, who else has to act?**
Keep the caller's scope, permissions and output format. This is reasoning
guidance, not a new approval gate or a change to review-risk scoring.

## Follow one change

Choose the level being assessed (for example, packages within a service).
Start with a project requirement, ADR, incident or known direction. Trace one
plausible change from its owner to its consumers. This is a **change vector**:
name the trigger, what should change, and what should keep working untouched.
Label hypothetical examples. Cite the relevant contract, source symbols or
tests on both sides; for a proposed design, cite the proposed responsibilities.

Look beyond imports. Search for the same decision in validators, serialized
fields, queries, defaults and failure handling. Verify that apparently similar
rules really answer the same question. A preview and an authoritative decision
may intentionally have different requirements.

## Assess each material relationship

1. **Strength — what must each side know?** Name the specific knowledge and
   whether the dependency is explicit or implicit. Classify by what consumers
   rely on, even when the public interface has a reassuring name.

   | Kind | Evidence in a consumer |
   | --- | --- |
   | Intrusive | Reads private storage or relies on an undocumented implementation detail. |
   | Functional | Recreates a decision that must agree with the owner, even without a direct call. |
   | Model | Depends on another component's internal concepts or state transitions. |
   | Contract | Needs only a published promise that survives internal changes. |

2. **Distance — what does coordination cost?** Identify the edits, owners,
   tests, deployment order and compatibility window involved. A single release
   can make shared knowledge cheap. Independent releases, separate teams or
   runtime dependencies can make even a small mismatch costly. Directory
   layout alone doesn't establish ownership or release independence.
3. **Volatility — what is likely to change, and why?** Separate evolving
   requirements from provider or format changes, mechanical churn and edits
   forced by other components. Frequent commits don't prove shifting policy;
   a quiet area may be difficult to change. Mark missing evidence unknown.
   Surface a question only if its answer could change the recommendation.

## Make a decision

Describe a concrete cascade: trigger → forced edits or rollout constraint →
observable failure or maintenance cost. Prioritize likely, expensive cascades.
If the evidence only suggests a possibility, report an assumption or question,
not a defect. Respect explicit project constraints.

- If a changing decision crosses independent releases, consider keeping the
  decision with one owner and publishing only the outcome. Weigh compatibility,
  latency and availability costs before adding a call.
- If two parts must evolve together, consider keeping them close. A new
  service may increase coordination. Conversely, unrelated code sharing a
  package warrants separation only if it causes a concrete cost.
- If coordination is cheap or infrequent, explain why accepting it is reasonable,
  what protects it and what would justify revisiting it. Low volatility does
  not excuse a current correctness or security failure.

For example, if an export provider renames a field, its adapter should change.
If a billing screen must also change, trace where the raw field escaped.
If the screen consumes a stable export status, that is evidence the boundary
works. A contract test can check that the same status reaches the consumer
after a wire-format change without asserting which private mapper ran.
