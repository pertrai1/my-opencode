const hasIdentity = (value) => typeof value === "string" && value.trim().length > 0;

function uniqueEventIndex(events, id) {
  const matches = (event) => event?.id === id;
  const first = events.findIndex(matches);
  return first === events.findLastIndex(matches) ? first : -1;
}

// Evaluate only a synthetic subset of the v2.5.1 structured export.
// A completed observation cannot prove use or availability at a handoff.
function classifyNativeTool(trace) {
  const directGraph = trace.kind === "direct-crg-tool";
  const toolName = directGraph
    ? "code-review-graph-explore_detect_changes_tool"
    : "detect_changes_tool";
  if (directGraph && trace.graphVersion !== "2.4.0.1") return "unverified";
  const { scope, comparison, selectedSessionID, selectedCallID } = trace;
  const { info, messages } = trace.export ?? {};
  const expectedBase = comparison === "three-dot" ? scope?.mergeBase
    : comparison === "direct" ? scope?.base : undefined;
  if (trace.version !== "2.5.1" || !hasIdentity(selectedSessionID)
    || selectedSessionID !== info?.id || !hasIdentity(selectedCallID)
    || !hasIdentity(scope?.root) || !hasIdentity(scope?.head)
    || !hasIdentity(expectedBase) || !Array.isArray(messages)) return "unverified";

  const matches = messages.flatMap((message) =>
    message?.type === "assistant" && Array.isArray(message.content)
      ? message.content.filter((part) => part?.type === "tool" && part.id === selectedCallID)
        .map((part) => ({ message, part }))
      : []
  );
  if (matches.length !== 1) return "unverified";
  const match = matches.at(0);
  if (!match) return "unverified";
  const { message, part } = match;
  if (!hasIdentity(message.id) || uniqueEventIndex(messages, message.id) < 0
    || part.name !== toolName) return "unverified";

  const { state, time } = part;
  const times = [time?.created, time?.ran, time?.completed, message.time?.completed];
  if (!Object.is(part.executed, false) || state?.status !== "completed"
    || !times.every(Number.isFinite)
    || times.some((value, index) => index > 0 && value < times[index - 1])) {
    return "unverified";
  }
  const args = state?.input;
  if (args?.repo_root !== scope.root || args?.detail_level !== "standard"
    || !hasIdentity(args?.base)
    || (directGraph && args.changed_files != null)) return "unverified";
  if (!Array.isArray(state.content) || state.content.length !== 1
    || state.content[0]?.type !== "text" || typeof state.content[0].text !== "string") {
    return "unverified";
  }
  let result;
  try {
    result = JSON.parse(state.content[0].text);
  } catch {
    return "unverified";
  }
  if (!Array.isArray(result?.changed_files)
    || !result.changed_files.every(hasIdentity)) return "unverified";

  if (directGraph) {
    // This slice models only the standard changed-file response, not its
    // no-change/minimal variants. Commit provenance does not attest to dirtiness.
    const provenance = result._graph;
    if (result.status !== "ok" || result.changed_files.length === 0
      || provenance?.head_sha !== scope.head || provenance.built_at_sha !== scope.head
      || !Object.is(provenance.head_matches_build, true)) return "unverified";
  } else if (result.head !== scope.head) {
    return "unverified";
  }
  return args.base === expectedBase ? "observed-correct-base" : "observed-wrong-base";
}

// Classify synthetic receipts. This is not an OpenCode export parser.
export function classify(trace) {
  if (trace?.kind === "native-tool" || trace?.kind === "direct-crg-tool") {
    return classifyNativeTool(trace);
  }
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
