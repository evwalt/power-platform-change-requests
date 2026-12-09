using Microsoft.Data.Sqlite;

sealed record StatusRow(
    long Id, string Title, string ProgramArea, string RequestKind, string Stage, string Priority,
    string SubmittedAt, string TargetAt, string? ReleaseReference, string? ReleasedAt,
    long TotalTests, long PassedTests, string? LatestUat, string SlaStatus);

sealed class Reporting(string directory)
{
    public const string Snapshot = "2026-12-09T12:00:00Z";
    public const string SampleWindowStart = "2026-12-01T00:00:00Z";

    public SqliteConnection CreateSample()
    {
        var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();
        try
        {
            using var command = connection.CreateCommand();
            command.CommandText = File.ReadAllText(Path.Combine(directory, "schema.sql"));
            command.ExecuteNonQuery();
            command.CommandText = File.ReadAllText(Path.Combine(directory, "seed.sql"));
            command.ExecuteNonQuery();
            return connection;
        }
        catch
        {
            connection.Dispose();
            throw;
        }
    }

    public IReadOnlyList<StatusRow> Read(SqliteConnection connection, string? programArea = null,
        string since = SampleWindowStart, string asOf = Snapshot)
    {
        using var command = connection.CreateCommand();
        command.CommandText = File.ReadAllText(Path.Combine(directory, "status.sql"));
        command.Parameters.AddWithValue("@program_area", (object?)programArea ?? DBNull.Value);
        command.Parameters.AddWithValue("@submitted_since", since);
        command.Parameters.AddWithValue("@as_of", asOf);
        using var reader = command.ExecuteReader();
        var rows = new List<StatusRow>();
        while (reader.Read())
        {
            rows.Add(new StatusRow(reader.GetInt64(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
                reader.GetString(4), reader.GetString(5), reader.GetString(6), reader.GetString(7),
                OptionalText(reader, 8), OptionalText(reader, 9), reader.GetInt64(10), reader.GetInt64(11),
                OptionalText(reader, 12), reader.GetString(13)));
        }
        return rows;
    }

    public void Verify()
    {
        using var connection = CreateSample();
        var rows = Read(connection);
        var released = rows.Single(row => row.Id == 101);
        if (released is not { TotalTests: 2, PassedTests: 2, LatestUat: "Accepted", SlaStatus: "Met" }
            || rows.Single(row => row.Id == 102).LatestUat is not null
            || rows.Single(row => row.Id == 103).SlaStatus != "Overdue"
            || rows.Single(row => row.Id == 104) is not { SlaStatus: "Open", TargetAt: "2026-12-12T10:00:00Z" }
            || !Read(connection, "Use Reporting").Select(row => row.Id).SequenceEqual(new long[] { 101, 103 })
            || Read(connection, "' OR 1=1 --").Any()
            || !Read(connection, since: "2026-12-09T00:00:00Z").Select(row => row.Id).SequenceEqual(new long[] { 104 })
            || Read(connection, asOf: "2026-12-09T09:00:00Z").Single(row => row.Id == 103).SlaStatus != "Open")
            throw new InvalidOperationException("SQLite reporting results did not match the fixture.");

        using var command = connection.CreateCommand();
        command.CommandText = "UPDATE release SET released_at_utc = '2026-12-08T14:00:00Z' WHERE id = 1;";
        command.ExecuteNonQuery();
        if (Read(connection).Single(row => row.Id == 101).SlaStatus != "Met")
            throw new InvalidOperationException("A release at the deadline should meet its target.");

        command.CommandText = "UPDATE release SET released_at_utc = '2026-12-08T15:00:00Z' WHERE id = 1;";
        command.ExecuteNonQuery();
        if (Read(connection).Single(row => row.Id == 101).SlaStatus != "Missed")
            throw new InvalidOperationException("Late release should miss its target.");

        command.CommandText = "INSERT INTO test_case VALUES (99, 999, 'Orphan', 'Pending');";
        try
        {
            command.ExecuteNonQuery();
            throw new InvalidOperationException("An orphaned test case was accepted.");
        }
        catch (SqliteException error) when (error.SqliteExtendedErrorCode == 787)
        {
            Console.WriteLine($"SQLite reporting: PASS (rollup, current-round UAT, bound filters, SLA boundaries, foreign keys; SQLite {connection.ServerVersion})");
        }
    }

    private static string? OptionalText(SqliteDataReader reader, int index) =>
        reader.IsDBNull(index) ? null : reader.GetString(index);
}
