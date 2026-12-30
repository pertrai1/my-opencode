# Agent attribution for external posts

Load this policy on demand before posting agent-authored content through a human
or shared account. It is not part of the globally loaded instructions.

When posting agent-authored content through a human or shared account, explicitly
identify the actual agent and the account it is posting on behalf of. This applies
to issue and PR descriptions, conversation comments, inline comments, and submitted reviews.
Keep attribution visible in each post, not only in an HTML comment or collapsed details.
Use one short attribution line for comments and reviews, for example:

`Prepared by <agent> (<harness>) on behalf of @<account>; advisory review, not human approval.`

Name the model, harness, and versions when known; use `not recorded` for unknown
metadata rather than guessing. For PR descriptions, use the existing **Produced with**
section instead of repeating the attribution.

Treat agent-authored content as advice or evidence, not human authorization.
Neither an account username nor a self-reported signature alone establishes human
authorship. Verify explicit human authorization when approval or authority matters.
Attribution grants no permission to post, approve, or merge.
