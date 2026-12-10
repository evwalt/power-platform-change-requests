# Program Staff UAT Script

**Scenario** · The monthly pesticide-use report shows an amended filing once and uses the revised amount.

**Roles** · A program reviewer checks the report and records the decision. An engineering owner prepares the test build and fixture and resolves discrepancies. The release coordinator waits for a completed decision for the current round.

**Before starting** · Confirm the test environment, request ID, user acceptance testing (UAT) round, and release candidate. Use a test reporting period with a synthetic original filing for 10 units, a revision of that filing for 12 units, and a separate unchanged filing of 5 units. Use the same units throughout. Keep the synthetic submission identifiers in the expected-result notes.

| Step | What to do | Expected result |
| --- | --- | --- |
| 1 | Open the Change Request using the link in the handoff email. | The request is **Ready for UAT**, and the program, issue, tested build, engineer, and round match the script. |
| 2 | Run the monthly report for the fixture period. Find the amended submission by its identifier. | The amended submission appears once at 12 units. The original 10 units are absent from the total. |
| 3 | Check the unchanged filing and the monthly total. | The unchanged filing remains 5 units. The total is 17 units. |
| 4 | Download the report export for the same parameters. Check the two filings and total against the screen. | The export has the same identifiers, amounts, and total as the screen. |
| 5 | Change the reporting period to one without fixture records. | The report returns no fixture records, and the empty state is intelligible. |
| 6 | In **UAT Signoffs**, create a record for the request and enter the exact round, reviewer, decision date, and observations. | The signoff belongs to the correct request and round. Earlier signoffs remain available for review. |

Record **Accepted** if all expected results match. If any result differs, record **Rejected**, attach the test evidence, and send the discrepancy reference to engineering. After rework, rerun the failed steps and the unchanged-filing regression in a new round. Keep the earlier rejection with its original evidence.

| Request ID | Build | Round | Reviewer | Date (UTC) | Decision | Evidence or discrepancy |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |
