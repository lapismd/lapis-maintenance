# Bounded hosted review reads

The compact approval footer renders a short checking status, then a visible
resource-specific failure and Retry control. It never renders a skeleton.
Hosted reads bound the complete fetch/body/pending operation to twenty seconds;
commands have a separate sixty-second uncertain-response deadline and are never
replayed. Periodic refresh waits for all review resources, including approvals.
GitHub identity rate limits retain encrypted sessions and carry retry timing;
invalid credentials and identity substitution still revoke access.

Focused evidence: `hosted-api`, `review-refresh` and server `auth` unit tests:
6 passed before the change, 10 passed after, zero failures. Cold browser
`compact-review.browser.test.ts`: 6 passed, zero failures, including compact
loading, visible failure and successful Retry. Wider lanes and hosted release
receipts are recorded by the PR checks on the final head.
