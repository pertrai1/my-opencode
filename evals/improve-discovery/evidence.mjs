const hasIdentity = (value) => typeof value === "string" && value.trim().length > 0;

function uniqueEventIndex(events, id) {
  const matches = (event) => event?.id === id;
  const first = events.findIndex(matches);
  return first === events.findLastIndex(matches) ? first : -1;
}

// Classify synthetic receipts. This is not an OpenCode export parser.
export function classify(trace) {
  if (trace?.kind === "routing") {
    const accepted = Array.isArray(trace.events) && trace.events.some((event) =>
      event?.type === "routing.decision" && Object.is(event.accepted, true) && hasIdentity(event.id)
    );
    // This discovery fixture does not model prompt-correlated application outcomes.
    return accepted ? "unverified" : "no-accepted-decision";
  }
  if (trace?.kind !== "graph") return "unverified";
  const { scope, events, comparison, handoffResult } = trace;
  if (!hasIdentity(scope?.root) || !hasIdentity(scope?.head) || !Array.isArray(events)) {
    return "unverified";
  }
  const expectedBase = comparison === "three-dot" ? scope.mergeBase
    : comparison === "direct" ? scope.base : undefined;
  if (!hasIdentity(expectedBase) || !hasIdentity(handoffResult)) return "unverified";

  // Events represent only evidence visible before the handoff.
  const resultIndex = uniqueEventIndex(events, handoffResult);
  if (resultIndex < 0) return "unverified";
  const result = events[resultIndex];
  if (!hasIdentity(result.callId) || result.head !== scope.head || !Array.isArray(result.changed_files)) {
    return "unverified";
  }
  const callIndex = uniqueEventIndex(events, result.callId);
  if (callIndex < 0 || callIndex >= resultIndex) return "unverified";
  const call = events[callIndex];
  const args = call?.args;
  if (call?.tool !== "detect_changes_tool" || args?.repo_root !== scope.root
    || args?.detail_level !== "standard" || !hasIdentity(args.base)) {
    return "unverified";
  }
  return args.base === expectedBase ? "correct-base" : "wrong-base";
}

// Compare the original normalized receipt locally; share only the verdict.
export function projectEvidence(trace) {
  return { verdict: classify(trace) };
}

export default function grade(_output, { vars }) {
  const trace = vars.trace;
  const actual = classify(trace);
  const projection = projectEvidence(trace);
  const projectionMatches = JSON.stringify(projection) === JSON.stringify({ verdict: vars.expected });
  const pass = actual === vars.expected && projectionMatches;
  const projectionStatus = projectionMatches ? "matched" : "mismatched";
  return {
    pass,
    score: Number(pass),
    reason: `Expected ${vars.expected}; observed ${actual}; verdict-only projection ${projectionStatus}`,
  };
}
