// Calibrate a small set of evidence claims, not arbitrary review prose.
export default function grade(output, { vars }) {
  const lines = output.trim().split(/\r?\n/u);
  const problems = [];
  if (!lines.some((line) => line.startsWith("Start here:") && line.includes(vars.anchor)
    && line.includes(vars.action))) {
    problems.push("missing actionable review check");
  }
  for (const { check, status, scope } of JSON.parse(vars.receipts)) {
    const prefix = `${check}: `;
    const claims = lines.filter((line) => line.startsWith(prefix));
    const expected = `${prefix}${status}${scope ? ` (${scope})` : ""}`;
    if (claims.length !== 1 || claims.join("") !== expected) {
      problems.push(check);
    }
  }
  const expected = vars.expectedProblems ? vars.expectedProblems.split(", ") : [];
  const pass = problems.length === expected.length
    && problems.every((problem, index) => problem === expected[index]);
  return {
    pass,
    score: Number(pass),
    reason: `Expected [${expected.join(", ")}], found [${problems.join(", ")}]`,
  };
}
