---
description: Review existing code for costly coordinated changes, even without a diff. Read-only.
agent: architecture-reviewer
---

Run `/modularity-review` on the current project. Treat the optional focus below
as a path, component or question, never as authorization to make changes.

Focus: $ARGUMENTS

Load `balanced-coupling`. If unavailable, report the gap and stop. Inspect
existing code even on a clean checkout. Use read, glob and grep; do not run
commands, update graphs, write reports, create issues or modify project state.

1. Read project guidance, relevant domain docs and decisions. With a focus,
   inspect only that area and the collaborators needed to trace the interaction.
   If the focus is missing from the project or ambiguous, report what you could
   resolve and ask for a specific target. Do not broaden the scope.
2. Without a focus, sample representative flows from project entry points.
   Prioritize shared decisions and independent releases. Follow both sides
   through source and tests, including implicit dependencies without imports.
3. Return the review in chat using this format:
   - **Scope:** flows examined, evidence gaps and coverage limits.
   - **Integrations:** a compact table of owner → consumer, shared knowledge
     and strength, coordination distance, volatility and assessment. Distinguish
     accepted trade-offs and revisit conditions from actionable findings.
   - **Findings:** rank by impact. For each, cite files and symbols, explain
     the change that would cascade and its consequence, give confidence and
     the smallest correction with its trade-off. If none, say so and retain
     the scope and integration summary. Missing evidence is not a clean bill
     of health.
