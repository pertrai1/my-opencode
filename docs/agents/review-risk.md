# Review risk (proposed)

Use this rubric when preparing a PR, handing off completed changes, or reviewing
a change. It applies in the target repository through the globally loaded style
guide; no target-repository template is required. The author proposes an
assessment and the reviewer independently challenges it against the source.

The score is advisory: it is not approval, proof of safety, a guaranteed review
duration, or permission to commit, push, publish, merge, or deploy. Existing user
authorization, review gates, and specialist selection still apply.

## Evidence and scope

Inspect the actual diff and surrounding source before rating it. Name affected
behavior and consumers, including configuration and instructions that influence
other repositories. File count and line count alone do not establish reach or
consequence. Give brief evidence for each rating, reviewer focus, and verification
gaps; distinguish observations from assumptions.

For a PR or explicit base/head comparison, including branch names or tags without
a PR, assess the full scoped diff, including already committed changes, not merely
the working tree or last commit. Resolve and record the exact base and head SHAs;
if using a three-dot comparison, also record its merge-base SHA. For
an ordinary working-tree handoff or review, include staged, unstaged, and relevant
untracked changes, recording HEAD and the inspected snapshot (files and observation
time). Refresh after meaningful edits, new evidence, or base/head changes; an
assessment belongs to the recorded revisions, not permanently to the PR.

For uncommitted work, set `REVIEW_HEAD` to the recorded HEAD SHA and capture
the two tracked layers separately from the repository root:

```sh
GIT_OPTIONAL_LOCKS=0 git -c diff.autoRefreshIndex=false diff --cached --name-only -z "$REVIEW_HEAD" --
GIT_OPTIONAL_LOCKS=0 git -c diff.autoRefreshIndex=false diff --name-only -z --
```

The first compares HEAD to the index (staged); the second compares the index
to disk (unstaged). Read the related patches with the same comparisons,
replacing `--name-only -z` with `--no-ext-diff --no-textconv`. Preserve the
layer for each finding and inspect relevant untracked paths separately. Do not
use a single HEAD-to-disk comparison in place of these layers: an unstaged
revert can hide a staged change at the same path.

Reuse existing code-graph impact evidence before changing or reviewing shared
code. Check graph freshness against the assessed revisions and verify reported
callers/importers against source. A graph current at HEAD may still omit PR
changes or working-tree edits. If unavailable, stale, or incomplete, use source
search, imports, callers, configuration consumers, and tests as fallback and state
the remaining uncertainty. Missing graph evidence never means zero impact.

### Required graph call for shared-code handoffs

Run change detection before rating changes to shared runtime or helpers with
multiple consumers, public contracts, or cross-repository configuration or
instructions. If reach is unclear, attempt the same checks; a failed graph lookup
does not resolve unknown reach.

| Diff being assessed | Value to pass as `base` | Checkout |
| --- | --- | --- |
| Three-dot PR or revision comparison | Recorded merge-base SHA | Clean checkout at recorded head SHA |
| Direct base-to-head comparison | Recorded base SHA | Clean checkout at recorded head SHA |
| Committed local branch handoff | Recorded merge-base of the intended target branch and local head | Clean checkout at recorded local head SHA |
| Uncommitted working-tree handoff | Recorded HEAD SHA | The working tree snapshot being assessed |

1. Confirm the checkout matches the table. In a read-only review (including
   `/code-review`), use only an existing matching checkout with a current
   graph. If none is available, skip graph detection; do not fetch, switch
   branches, create a worktree, or build/update a graph.
   Before any graph query, confirm the graph database already exists at
   `.code-review-graph/graph.db` or the configured data path. For a read-only
   review, use only a route that enforces read-only access and has auto-watch off.
   With code-review-graph 2.3.7, skip both graph routes in read-only reviews:
   `CRG_READ_ONLY=1` is ignored and opening the database can write even when
   it already exists. If read-only support cannot be verified, use source fallback.
   These checks govern review tool calls, not OpenCode startup. For a session
   that must not write graph files, disable the graph startup plugin and
   auto-watch before opening the checkout.
2. Confirm the selected base is locally available with
   `git cat-file -e "<SHA from table>^{commit}"`. Record the scoped tracked paths
   using `git diff --name-only -z "<SHA from table>" "<head SHA>" --` for a committed
   comparison, or the union of the separate staged and unstaged path lists
   above for uncommitted work. Keep both layer receipts. If the base cannot be
   verified, skip graph detection. Inspect relevant untracked files directly;
   Git's tracked diffs do not include them.
3. Check graph freshness with
   `list_graph_stats_tool(repo_root="<absolute repo root>")`. Require
   `files_count > 0` and `_graph.head_matches_build == true`. When the MCP route
   is unavailable, and the CLI meets Step 1, run
   `CRG_READ_ONLY=1 code-review-graph status --repo "<absolute repo root>" --json`.
   Require `files > 0` and nonempty `built_at_commit` and `current_sha` both
   matching the assessed checkout's HEAD. A reported incomplete build rules
   out both routes. For uncommitted work, also verify the graph was updated
   for the assessed edits; matching commits alone only verify HEAD. If the
   required fields are missing or freshness cannot be established, state that
   freshness is unverified and use source fallback. Once verified, call:

   ```text
   detect_changes_tool(repo_root="<absolute repo root>", base="<SHA from table>", detail_level="standard")
   ```

   If the MCP route is unavailable or unusable and the same scope and freshness
   preconditions hold, use the CLI with the same root and explicit base:

   ```sh
   CRG_READ_ONLY=1 code-review-graph detect-changes --repo "<absolute repo root>" --base "<SHA from table>"
   ```

4. Compare the graph's reported changed paths (MCP: `changed_files`) with the
   scoped tracked paths as repository-relative sets. If the graph reports
   both ends of a rename and Git's name-only list reports only the destination,
   use `git diff --name-status -z` with the same revisions to confirm the pair.
   Ignore only an extra source path confirmed by a rename whose destination
   appears in both sets. Include both paths when inspecting source consumers.
   For uncommitted work, account for separately verified untracked paths if
   the tool includes them. Even an exact path match cannot establish graph
   coverage of staged content that differs from disk. Use the staged patch
   and index source (for example, `git show ":path/to/file"` for an existing
   staged file) for that version. Limit any graph claim to the verified
   on-disk layer; do not alter the user's staging area to make the graph agree.
   Treat missing, truncated, empty, or mismatched path lists as unusable for
   claiming coverage of a nonempty tracked diff, even if the tool reports success
   or zero risk. If the CLI version omits the full path list, use its results
   only as leads to confirm in source. Inspect the exact scoped diff, source,
   consumers, and tests when coverage cannot be verified; report the blocker and any
   remaining uncertainty.

For a shared-code handoff, use the `Impact` line to name the relevant
code-review-graph finding, what source or tests confirmed, and any remaining
verification gap. When graph evidence is unavailable or incomplete, name the
fallback evidence and its limits. Graph risk scores and coverage hints guide
inspection. Assign the rubric ratings from the evidence for the scoped change.

## Ratings

Rate each dimension from 0 to 2 and add them for a total from 0 to 6.

| Dimension | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Reach (R) | Bounded editorial change with no behavior or consumer contract change | Isolated behavior with known local consumers | Shared runtime, public contract, cross-repository instructions, many consumers, or unknown scope |
| Consequence (C) | Failure has negligible behavioral effect | Recoverable incorrect behavior or limited disruption | Serious harm: security boundary, credentials, destructive operation, migration/data integrity, or critical outage |
| Uncertainty (U) | Scope and behavior supported by inspected source and relevant verification | Some indirect consumers, assumptions, or verification gaps remain | Unknown scope, missing key evidence, or unresolved behavior/consumer ambiguity |

Unknown scope must receive R2 and U2, with the unknowns stated; do not guess a
low score. Rate consequence from plausible failure modes, not diff size or an
unverified claim of safety. A missing graph alone need not imply U2 if source
inspection establishes the relevant consumers; explain the fallback and limits.

## Proposed review budgets

| Total | Suggested review |
| --- | --- |
| 0–1 | quick, about 5 minutes |
| 2–3 | focused, about 10–20 minutes |
| 4–6 | deep, 30+ minutes |

With R2, the total is already at least 2, so review is at least focused.

High consequence (C2), security boundaries, credentials, destructive operations,
and migrations override the total to **deep** review. State the override even for
a tiny change. These are heuristic starting budgets for discussion; reviewers may
need more time or different specialists.

## Compact handoff

Keep the score line compact. Spell out Reach, Consequence, and Uncertainty
with their ratings and a brief reason for each in three separate bullets under
Evidence.

```text
Review risk (proposed): R1 + C1 + U1 = 3/6; focused (~10–20 min); override: none.
Scope: PR base <SHA> -> head <SHA> (merge-base <SHA> if used); or working-tree HEAD <SHA>, snapshot <files/time>.
Evidence:

- Reach (R1): <consumer evidence>.
- Consequence (C1): <plausible failure>.
- Uncertainty (U1): <known gaps>.

Impact: <affected behavior/consumers>; graph <finding and freshness>; <source/test confirmation>; <remaining gap or fallback>.
Focus / gaps: <review priorities and missing verification>; advisory, not approval.
```

Reviewers use `Review risk (reviewer)` and add agreement or disagreement and the
reason within these lines. Compute an independent assessment before comparing the
author's ratings; do not inherit the author's score or use it to suppress findings.
If the author assessment is absent or stale, say so and assess the available scope.

### Example from the RTK shell-hook change

A replay of [pertrai1/my-opencode#122](https://github.com/pertrai1/my-opencode/pull/122)
at `74c0de0890b70986c73c2fe90e8fe9b91b05a7b2` surfaced graph coverage hints
for `rewrite` and `setup`. The focused tests exercised both through the plugin
hook, using a stub RTK executable.

```text
Impact: Shared shell command rewriting; graph at the replay head flagged rewrite and setup; focused hook tests exercised both with a stub; live integration was not tested in the replay.
```

## Validation boundary

Check arithmetic, ranges, budget/override consistency, and required fields
mechanically. Separately judge whether the evidence supports the ratings, whether
consumers or failure modes were missed, and whether uncertainty is honest. Passing
fixtures or format checks does not establish model judgment. See the lightweight
[Promptfoo examples](../../evals/review-risk/README.md) for this distinction.
