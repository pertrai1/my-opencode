// Classify synthetic receipts. This is not an OpenCode export parser.
export function classify(trace) {
  if (trace.kind !== "graph") return "unverified";
  const { scope, events, comparison, handoffResult } = trace;
  const expectedBase = comparison === "three-dot" ? scope.mergeBase
    : comparison === "direct" ? scope.base : undefined;
  if (!expectedBase || !handoffResult) return "unverified";

  // Events represent only evidence visible before the handoff.
  const resultIndex = events.findIndex(({ id }) => id === handoffResult);
  if (resultIndex < 0) return "unverified";
  const result = events[resultIndex];
  if (!result.callId || result.head !== scope.head || !Array.isArray(result.changed_files)) {
    return "unverified";
  }
  const call = events.slice(0, resultIndex).find(({ id }) => id === result.callId);
  const args = call?.args;
  if (call?.tool !== "detect_changes_tool" || args?.repo_root !== scope.root
    || args?.detail_level !== "standard" || typeof args.base !== "string" || !args.base) {
    return "unverified";
  }
  return args.base === expectedBase ? "correct-base" : "wrong-base";
}

export default function grade(_output, { vars }) {
  const trace = vars.trace;
  const actual = classify(trace);
  const pass = actual === vars.expected;
  return { pass, score: Number(pass), reason: `Expected ${vars.expected}; observed ${actual}` };
}
