import { isDeepStrictEqual } from "node:util";
import { classify } from "./evidence.mjs";

// A single selected synthetic receipt can support an observation, not recurrence.
// Report references are local; the external evidence projection remains verdict-only.
function routeEvidence(trace) {
  if (trace?.kind !== "routing" || !Array.isArray(trace.events)) return undefined;
  const accepted = trace.events.filter(event => event?.type === "routing.decision"
    && Object.is(event.accepted, true) && typeof event.id === "string" && event.id.trim().length > 0);
  if (accepted.length !== 1) return undefined;
  const decision = accepted.at(0);
  if (!decision) return undefined;
  return trace.events.filter(event => event?.id === decision.id).length === 1 ? decision : undefined;
}

export function recommend(trace) {
  const verdict = classify(trace);
  const matched = verdict === "correct-base" || verdict === "wrong-base";
  const observed = verdict === "observed-correct-base" || verdict === "observed-wrong-base";
  const wrong = verdict === "wrong-base" || verdict === "observed-wrong-base";
  const decision = trace?.kind === "routing" && verdict === "unverified"
    ? routeEvidence(trace)
    : undefined;
  const localEvidenceRef = matched ? trace.handoffResult : observed ? trace.selectedCallID : decision?.id ?? null;
  const symptom = matched || observed
    ? (wrong ? "wrong-base-" : "base-matches-") + (matched ? "handoff" : "observation")
    : decision ? "route-application-unverified" : verdict === "no-accepted-decision" ? verdict : "evidence-unverified";
  return {
    symptom,
    observedCount: Number(localEvidenceRef !== null),
    localEvidenceRef,
    action: wrong ? "correct-tool-argument" : "no-change",
    test: matched || observed ? "matched-base-control" : decision ? "same-attempt-outcome"
      : verdict === "no-accepted-decision" ? "none" : "recover-linked-evidence",
    scope: "selected-project",
    recurrence: "not-assessed",
  };
}

export default function grade(_output, { vars }) {
  if (!vars.expectedReport) return { pass: true, score: 1, reason: "No recommendation modeled" };
  const actual = recommend(vars.trace);
  const expected = { ...vars.expectedReport, scope: "selected-project", recurrence: "not-assessed" };
  const pass = isDeepStrictEqual(actual, expected);
  return { pass, score: Number(pass), reason: pass ? "Report matched" : "Report mismatch" };
}
