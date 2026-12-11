using System.Globalization;
using System.Net;
using System.Text;

static class StatusPage
{
    public static IReadOnlyList<(string? Name, string Route)> Programs { get; } =
        [(null, "/"), ("Product Registration", "/product-registration/"), ("Use Reporting", "/use-reporting/")];

    public static string Render(IReadOnlyList<StatusRow> rows, string? program)
    {
        var viewTitle = Encode(program ?? "All programs");
        var tableRows = new StringBuilder();
        foreach (var row in rows)
        {
            var release = row.ReleaseReference is null
                ? "" : $"<span class=\"release\">Release {Encode(row.ReleaseReference)}</span>";
            tableRows.AppendLine($"""
                <tr>
                  <th scope="row">CR-{row.Id}<span class="request">{Encode(row.Title)}</span></th>
                  <td>{Encode(row.ProgramArea)}</td><td>{Encode(row.Stage)}{release}</td><td>{Encode(row.Priority)}</td>
                  <td><time datetime="{Encode(row.TargetAt)}">{DisplayTime(row.TargetAt)}</time><span class="sla">{Encode(row.SlaStatus)}</span></td>
                  <td>{row.PassedTests} / {row.TotalTests}</td><td>{Encode(row.LatestUat ?? "Pending")}</td>
                </tr>
                """);
        }

        var report = rows.Count == 0 ? "<p>No requests match this program area.</p>" : $"""
            <table>
              <caption>Change requests by priority</caption>
              <thead><tr>
                <th scope="col">Request</th><th scope="col">Program area</th><th scope="col">Stage</th>
                <th scope="col">Priority</th><th scope="col">SLA target (UTC)</th>
                <th scope="col">Tests passed</th><th scope="col">Latest UAT</th>
              </tr></thead>
              <tbody>{tableRows}</tbody>
            </table>
            """;

        return $"""
            <!doctype html>
            <html lang="en">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <title>Regulatory change requests | {viewTitle}</title>
              <link rel="stylesheet" href="/status.css">
            </head>
            <body>
              <a class="skip" href="#main">Skip to request status</a>
              <main id="main" tabindex="-1">
                <header>
                  <h1>Regulatory change requests</h1>
                  <p>Sample snapshot as of <time datetime="{Reporting.Snapshot}">{DisplayTime(Reporting.Snapshot)} UTC</time>.</p>
                </header>
                <dl class="summary">
                  <div><dt>Open requests</dt><dd>{rows.Count(row => row.Stage != "Released")}</dd></div>
                  <div><dt>Overdue requests</dt><dd>{rows.Count(row => row.SlaStatus == "Overdue")}</dd></div>
                  <div><dt>Ready for UAT</dt><dd>{rows.Count(row => row.Stage == "Ready for UAT")}</dd></div>
                </dl>
                <div class="actions">
                  <nav aria-label="Filter by program area">
                    <ul>{string.Join("", Programs.Select(item => FilterLink(item, program)))}</ul>
                  </nav>
                  <a href="/status.csv">Download all requests (CSV)</a>
                </div>
                <section aria-label="Request results" tabindex="0" class="results">
                  {report}
                </section>
              </main>
            </body>
            </html>
            """;
    }

    public static byte[] ToCsv(IEnumerable<StatusRow> rows)
    {
        var csv = new StringBuilder("RequestId,Title,ProgramArea,RequestKind,Stage,Priority,SubmittedAtUtc,TargetAtUtc,ReleaseReference,ReleasedAtUtc,TotalTests,PassedTests,LatestUat,SlaStatus\r\n");
        foreach (var row in rows)
        {
            string[] values = [row.Id.ToString(CultureInfo.InvariantCulture), row.Title, row.ProgramArea,
                row.RequestKind, row.Stage, row.Priority, row.SubmittedAt, row.TargetAt, row.ReleaseReference ?? "",
                row.ReleasedAt ?? "", row.TotalTests.ToString(CultureInfo.InvariantCulture),
                row.PassedTests.ToString(CultureInfo.InvariantCulture), row.LatestUat ?? "", row.SlaStatus];
            csv.AppendJoin(',', values.Select(value => "\"" + value.Replace("\"", "\"\"") + "\""));
            csv.Append("\r\n");
        }
        return Encoding.UTF8.GetBytes(csv.ToString());
    }

    private static string FilterLink((string? Name, string Route) item, string? current) =>
        $"<li><a href=\"{item.Route}\"{(item.Name == current ? " aria-current=\"page\"" : "")}>{Encode(item.Name ?? "All programs")}</a></li>";

    private static string DisplayTime(string timestamp) =>
        DateTimeOffset.Parse(timestamp, CultureInfo.InvariantCulture)
            .ToUniversalTime().ToString("MMM d, yyyy HH:mm", CultureInfo.InvariantCulture);

    private static string Encode(string value) => WebUtility.HtmlEncode(value);
}
