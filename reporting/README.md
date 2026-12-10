# Reporting

The SQLite view `request_status` returns one row per request by aggregating test cases first and ranking signoffs within the current user acceptance testing (UAT) round by decision timestamp and primary key. Joining detail rows directly would multiply tests by signoffs. The parameterized `status.sql` query binds an optional program, an inclusive submission-window start, and a reference clock. The reference clock classifies open and overdue requests within the current fixture. Historical snapshots would require dated stage and release history. In SQL Server, a stored procedure could expose the same three inputs and use `DATEADD(hour, …)` for the target calculation. The report uses SQLite syntax and ran on SQLite.

The sample uses elapsed calendar hours from submission to release, UTC throughout, and a release exactly at its deadline meets the target. P1, P2, and P3 target 4, 24, and 72 hours. For this prototype, triage selects a priority and the report applies it to the whole request. A real service-level agreement (SLA) would need a decision about response versus resolution, working calendars, and reprioritization.

## Power BI Measure Specification

1. Run `scripts/dev_up.sh`, and download `status.csv` from the status page. Keep one row per `RequestId`.
2. In Power BI Desktop on Windows, choose **Home > Get data > Text/CSV > Transform Data**. Name the query **Request Status**. Use Whole Number for request ID and test counts, Date/Time for the three UTC timestamps, and Text for program, stage, priority, and SLA status. Keep empty release dates as null. Power BI Desktop requires Windows. [Power BI Desktop requirements](https://learn.microsoft.com/power-bi/fundamentals/desktop-get-the-desktop)
3. Choose **Modeling > New measure** for each expression in [measures.dax](measures.dax). Format **Release SLA Met %** as a percentage. Add cards for **Open Requests**, **Overdue Open**, and **Ready for UAT** and a slicer for **ProgramArea**.
4. Reconcile the sample before changing the model. All programs should show 3 open, 1 overdue, 1 ready for UAT, a 100% release SLA rate, and 3 hours median release lead time. Product Registration should show 2 open, 0 overdue, 1 ready for UAT, and blank release measures because no release qualifies.

`KEEPFILTERS` intersects a measure condition with the user's current filters. SLA attainment only includes releases with a known outcome, and `DIVIDE` returns blank when there are no qualifying releases. The median reports elapsed hours across released requests in the current selection. The SQL behaviors ran locally. The Data Analysis Expressions (DAX) is a written specification for reconciliation in Power BI.
