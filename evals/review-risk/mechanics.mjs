// Format/arithmetic checks only. This cannot judge evidence or semantic ratings.
export default function checkMechanics(output) {
  const fail = (reason) => ({ pass: false, score: 0, reason });
  if (typeof output !== "string")
    return fail("Expected a text assessment");
  const lines = output.trim().split(/\r?\n/);
  const [firstLine = ""] = lines;
  const header =
    /^Review risk \((?:proposed|reviewer)\): R([0-2]) \+ C([0-2]) \+ U([0-2]) = ([0-6])\/6; (quick|focused|deep) \([^\n]+\); override: (.+)\.$/.exec(
      firstLine.trimEnd(),
    );
  if (!header) return fail("Invalid rating range or assessment header");
  const [, reach, consequence, uncertainty, total, budget, override] = header;
  if (!override.trim()) return fail("Missing override reason or none");
  if (+reach + +consequence + +uncertainty !== +total)
    return fail("Incorrect sum");
  const overridden = override.trim().toLowerCase() !== "none";
  if (+consequence === 2 && !overridden)
    return fail("C2 requires an explicit override");
  const expected =
    overridden || +total >= 4 ? "deep" : +total >= 2 ? "focused" : "quick";
  if (budget !== expected) return fail("Budget does not match total/override");
  const [, scope, evidenceHeading, ...body] = lines.filter((line) => line.trim());
  if (!/^Scope: \S/.test(scope ?? ""))
    return fail("Missing scope");
  if (evidenceHeading?.trimEnd() !== "Evidence:")
    return fail("Expected an Evidence heading followed by three separate bullets");

  const impactAt = body.findIndex((line) => line.startsWith("Impact:"));
  const [impact, focus, ...extra] = impactAt < 0 ? [] : body.slice(impactAt);
  if (!/^Impact: \S/.test(impact ?? "") || !/^Focus \/ gaps: \S/.test(focus ?? "") || extra.length)
    return fail("Expected one Impact line and one Focus / gaps line");

  const evidence = [];
  for (const line of body.slice(0, impactAt)) {
    if (/^\s*[-*+]\s+/.test(line)) {
      evidence.push(line.trim());
    } else if (/^\s+\S/.test(line) && evidence.length) {
      const prior = evidence.pop();
      evidence.push(`${prior} ${line.trim()}`);
    } else {
      return fail("Expected three Evidence bullets; indent wrapped lines");
    }
  }
  const expectedLabels = [
    ["Reach", "R", reach],
    ["Consequence", "C", consequence],
    ["Uncertainty", "U", uncertainty],
  ];
  if (evidence.length !== expectedLabels.length)
    return fail("Expected three Evidence bullets: Reach, Consequence, Uncertainty");

  for (const [index, [name, letter, rating]] of expectedLabels.entries()) {
    const line = (evidence.at(index) ?? "").replace(/^([-*+]\s+)(\*\*|__)([^*_]+)\2/, "$1$3");
    const entry = /^[-*+]\s+(Reach|Consequence|Uncertainty) \(([RCU][0-2])\)(?=\s|[:–—-])(.+)$/.exec(line);
    if (!entry || entry[1] !== name || !entry[3].trim().replace(/^[:–—-]\s*/, ""))
      return fail(`Expected a ${name} Evidence bullet with a rating and reason`);
    if (entry[2] !== `${letter}${rating}`)
      return fail(`${name} Evidence rating does not match the score line`);
  }
  return {
    pass: true,
    score: 1,
    reason: "Mechanics pass; semantic judgment remains unverified",
  };
}
