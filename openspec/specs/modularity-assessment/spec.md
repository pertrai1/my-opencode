# modularity-assessment Specification

## Purpose

Help designers and reviewers predict which parts of a system must change together and decide whether that coordination is justified.

## Requirements

### Requirement: Assess the cost of coordinated change

Modularity assessments SHALL classify the knowledge shared by a pair of components, the cost of changing them together and the likelihood of change. Assessments MUST distinguish evidence from assumptions and allow justified coupling without imposing a score or gate.

#### Scenario: A rule is duplicated without a direct import

- **WHEN** two independently deployed components enforce the same changing rule
- **THEN** the assessment identifies implicit functional coupling, traces a specific inconsistent outcome and weighs a scoped correction against its cost

#### Scenario: A cohesive dependency is intentional

- **WHEN** related parts share a rule and evolve cheaply in one release
- **THEN** the assessment can recommend keeping them together and identifies what would change that judgment

#### Scenario: Activity is the only signal

- **WHEN** commit frequency is known but business direction and deployment ownership are unknown
- **THEN** the assessment reports uncertainty and distinguishes business change from implementation churn

### Requirement: Review existing systems on demand

`/modularity-review [focus]` SHALL provide read-only, in-chat evidence on existing integrations, independent of pending changes. It MUST state coverage limits and keep accepted trade-offs separate from findings.

#### Scenario: No pending changes

- **WHEN** invoked without arguments on a clean checkout
- **THEN** the reviewer samples representative project flows and summarizes their integrations, including when no issue is found

#### Scenario: Focused investigation

- **WHEN** given a path, component or question
- **THEN** the reviewer limits inspection to that scope and necessary collaborators and reports evidence, cascade, confidence, correction and trade-off for each finding
- **AND** an unresolved target is reported rather than silently widening the review

### Requirement: Carry local change expectations from discovery through review

Significant boundary decisions SHALL identify ownership, public contracts, private knowledge, accepted coordination and plausible changes expected to stay local. Review SHALL compare these expectations with actual dependencies where evidence exists.

#### Scenario: Ownership changes the design

- **WHEN** independent release needs would alter a proposed split
- **THEN** discovery surfaces the decision and asks only material unanswered questions, and design records its rationale and expected change scope

#### Scenario: An implementation spreads provider details

- **WHEN** a provider format change intended to stay in an adapter also forces consumer edits
- **THEN** architecture review explains the discrepancy, boundary review limits findings to changed edges and test review considers observable contract failures in the diff

#### Scenario: Routine local work

- **WHEN** the task does not affect a material boundary
- **THEN** no additional coupling interview, design section or assessment is required
