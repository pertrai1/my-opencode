const hasIdentity = (value) => typeof value === "string" && value.trim().length > 0;

function uniqueEventIndex(events, id) {
  const matches = (event) => event?.id === id;
  const first = events.findIndex(matches);
  return first === events.findLastIndex(matches) ? first : -1;
}

// Evaluate only a synthetic subset of the v2.5.1 structured export.
// A completed observation cannot prove use or availability at a handoff.
function nativeToolObservation(trace) {
  const directGraph = trace.kind === "direct-crg-tool";
  const toolName = directGraph
    ? "code-review-graph-explore_detect_changes_tool"
    : "detect_changes_tool";
  if (directGraph && trace.graphVersion !== "2.4.0.1") return undefined;
  const { scope, comparison, selectedSessionID, selectedCallID } = trace;
  const { info, messages } = trace.export ?? {};
  const expectedBase = comparison === "three-dot" ? scope?.mergeBase
    : comparison === "direct" ? scope?.base : undefined;
  if (trace.version !== "2.5.1" || !hasIdentity(selectedSessionID)
    || selectedSessionID !== info?.id || !hasIdentity(selectedCallID)
    || !hasIdentity(scope?.root) || !hasIdentity(scope?.head)
    || !hasIdentity(expectedBase) || !Array.isArray(messages)) return undefined;

  const matches = messages.flatMap((message) =>
    message?.type === "assistant" && Array.isArray(message.content)
      ? message.content.filter((part) => part?.type === "tool" && part.id === selectedCallID)
        .map((part) => ({ message, part }))
      : []
  );
  if (matches.length !== 1) return undefined;
  const match = matches.at(0);
  if (!match) return undefined;
  const { message, part } = match;
  if (!hasIdentity(message.id) || uniqueEventIndex(messages, message.id) < 0
    || part.name !== toolName) return undefined;

  const { state, time } = part;
  const times = [time?.created, time?.ran, time?.completed, message.time?.completed];
  if (!Object.is(part.executed, false) || state?.status !== "completed"
    || !times.every(Number.isFinite)
    || times.some((value, index) => index > 0 && value < times[index - 1])) {
    return undefined;
  }
  const args = state?.input;
  if (args?.repo_root !== scope.root || args?.detail_level !== "standard"
    || !hasIdentity(args?.base)
    || (directGraph && args.changed_files != null)) return undefined;
  if (!Array.isArray(state.content) || state.content.length !== 1
    || state.content[0]?.type !== "text" || typeof state.content[0].text !== "string") {
    return undefined;
  }
  let result;
  try {
    result = JSON.parse(state.content[0].text);
  } catch {
    return undefined;
  }
  if (!Array.isArray(result?.changed_files)
    || !result.changed_files.every(hasIdentity)) return undefined;

  if (directGraph) {
    // This slice models only the standard changed-file response, not its
    // no-change/minimal variants. Commit provenance does not attest to dirtiness.
    const provenance = result._graph;
    if (result.status !== "ok" || result.changed_files.length === 0
      || provenance?.head_sha !== scope.head || provenance.built_at_sha !== scope.head
      || !Object.is(provenance.head_matches_build, true)) return undefined;
  } else if (result.head !== scope.head) {
    return undefined;
  }
  return { args, result, expectedBase };
}

function classifyNativeTool(trace) {
  const observation = nativeToolObservation(trace);
  if (!observation) return "unverified";
  return observation.args.base === observation.expectedBase
    ? "observed-correct-base" : "observed-wrong-base";
}

// A narrow independent Git witness: one clean R100 rename or modified file.
// This is not a general diff decoder or proof of the server's effective base.
function classifyPathCoverage(trace, verdict) {
  if (trace.kind !== "direct-crg-tool" || verdict !== "observed-correct-base") {
    return "unverified";
  }
  const observation = nativeToolObservation(trace);
  const { scope, gitWitness: witness } = trace;
  if (!observation || !witness || !Object.is(witness.clean, true) || !Object.is(witness.diffRenames, true)
    || !hasIdentity(scope.repo) || witness.repo !== scope.repo
    || witness.root !== scope.root || witness.head !== scope.head
    || witness.base !== observation.expectedBase) return "unverified";

  const record = witness.nameStatus;
  if (!Array.isArray(record) || record.length === 0) return "unverified";
  const status = record.at(0);
  if (!((status === "R100" && record.length === 3)
    || (status === "M" && record.length === 2))) return "unverified";
  const expected = record.slice(1);
  if (!expected.every(hasIdentity) || new Set(expected).size !== expected.length) {
    return "unverified";
  }

  const { args, result } = observation;
  const budget = Object.hasOwn(args, "max_results") ? args.max_results : 25;
  const paths = result.changed_files;
  if (!Number.isSafeInteger(budget) || budget <= 0
    || typeof result.truncated !== "boolean"
    || result.changed_file_count !== expected.length
    || paths.length !== Math.min(expected.length, budget, 200)
    || new Set(paths).size !== paths.length
    || paths.some(path => !expected.includes(path))) return "unverified";
  if (paths.length === expected.length) return "complete";

  // The pinned direct reply slices an ordered Git record, not an arbitrary subset.
  return result.truncated && paths.every((path, index) => path === expected[index])
    ? "partial" : "unverified";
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
  const verdict = classify(trace);
  return trace && Object.hasOwn(trace, "gitWitness")
    ? { verdict, coverage: classifyPathCoverage(trace, verdict) }
    : { verdict };
}

export default function grade(_output, { vars }) {
  const trace = vars.trace;
  const actual = classify(trace);
  const projection = projectEvidence(trace);
  const expected = { verdict: vars.expected };
  if (vars.expectedCoverage !== undefined) expected.coverage = vars.expectedCoverage;
  const projectionMatches = JSON.stringify(projection) === JSON.stringify(expected);
  const pass = actual === vars.expected && projectionMatches;
  const projectionStatus = projectionMatches ? "matched" : "mismatched";
  return {
    pass,
    score: Number(pass),
    reason: `Expected ${vars.expected}; observed ${actual}; projection ${projectionStatus}; coverage ${projection.coverage ?? "not modeled"}`,
  };
}
