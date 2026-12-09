using System.Diagnostics;

static class Verification
{
    public static async Task RunAsync(Workflow workflow)
    {
        var baseline = new RequestInput();
        await Expect(workflow, baseline with { RequestTitle = "  " }, "Enter a title, problem, and program area.");
        await Expect(workflow, baseline with { Problem = "" }, "Enter a title, problem, and program area.");
        await Expect(workflow, baseline with { ProgramArea = "" }, "Enter a title, problem, and program area.");
        await Expect(workflow, baseline with { RequestKind = "" }, "Select a request type.");
        await Expect(workflow, baseline with { Urgency = "" }, "Select a valid impact and urgency.");
        await Expect(workflow, baseline with { NextStage = "Released" }, "Move the request to Triage first.");
        await Expect(workflow, baseline with { CurrentStage = "Unknown" }, "Select a valid current stage.");

        var triage = baseline with { CurrentStage = "Triage", NextStage = "Pending approval" };
        await Expect(workflow, triage with { Assignee = "" }, "Assign an engineer and an approver.");
        await Expect(workflow, triage with { ApprovalContact = "" }, "Assign an engineer and an approver.");
        await Expect(workflow, triage, "");

        var approval = baseline with { CurrentStage = "Pending approval", NextStage = "In progress" };
        await Expect(workflow, approval, "Record approval before starting work.");
        await Expect(workflow, approval with { NextStage = "Triage" }, "");
        await Expect(workflow, approval with { ApprovalRecorded = true }, "");

        var verification = baseline with { CurrentStage = "In progress", NextStage = "Ready for UAT" };
        const string reviewRequired = "Record peer review and passing tests, and assign a UAT reviewer.";
        await Expect(workflow, verification with { TestsPassed = true }, reviewRequired);
        await Expect(workflow, verification with { PeerReviewed = true }, reviewRequired);
        verification = verification with { TestsPassed = true, PeerReviewed = true };
        await Expect(workflow, verification with { UatContact = "" }, reviewRequired);
        await Expect(workflow, verification, "");

        var uat = baseline with { CurrentStage = "Ready for UAT", NextStage = "Released" };
        await Expect(workflow, uat with { NextStage = "In progress" }, "");
        await Expect(workflow, uat, "Record UAT acceptance and a release reference.");
        await Expect(workflow, uat with { UatAccepted = true, ReleaseReference = "" },
            "Record UAT acceptance and a release reference.");
        await Expect(workflow, uat with { UatAccepted = true }, "");
        await Expect(workflow, baseline with { CurrentStage = "Released" }, "Open a new request for follow-up work.");

        Console.WriteLine("Power Fx workflow: PASS (intake, approval, peer review, UAT, release, and rework)");
        await MeasureAsync(workflow, baseline);
    }

    private static async Task Expect(Workflow workflow, RequestInput input, string message)
    {
        var actual = await workflow.EvaluateAsync(input);
        if (actual.Validation != message)
            throw new InvalidOperationException(
                $"{input.CurrentStage} → {input.NextStage}: expected '{message}', got '{actual.Validation}'.");
    }

    private static async Task MeasureAsync(Workflow workflow, RequestInput baseline)
    {
        string[] ratings = ["High", "Medium", "Low", ""];
        string[][] expectedPriorities =
        [
            ["P1", "P2", "P2", "Unrated"],
            ["P2", "P2", "P3", "Unrated"],
            ["P2", "P3", "P3", "Unrated"],
            ["Unrated", "Unrated", "Unrated", "Unrated"]
        ];
        var sla = new Dictionary<string, int> { ["P1"] = 4, ["P2"] = 24, ["P3"] = 72, ["Unrated"] = 0 };
        var cases = (from i in Enumerable.Range(0, ratings.Length)
                     from j in Enumerable.Range(0, ratings.Length)
                     from title in new[] { baseline.RequestTitle, "  " }
                     select (Input: baseline with { Impact = ratings[i], Urgency = ratings[j], RequestTitle = title },
                         Priority: expectedPriorities[i][j])).ToArray();

        var watch = Stopwatch.StartNew();
        var matched = 0;
        const int repetitions = 100;
        for (var iteration = 0; iteration < repetitions; iteration++)
        {
            foreach (var sample in cases)
            {
                var result = await workflow.EvaluateAsync(sample.Input);
                var expectedMessage = string.IsNullOrWhiteSpace(sample.Input.RequestTitle)
                    ? "Enter a title, problem, and program area."
                    : sample.Priority == "Unrated" ? "Select a valid impact and urgency." : "";
                if (result != new Decision(expectedMessage, sample.Priority, sla[sample.Priority]))
                    throw new InvalidOperationException($"Rule mismatch for {sample.Input}: {result}");
                matched++;
            }
        }
        watch.Stop();
        Console.WriteLine(FormattableString.Invariant(
            $"Power Fx benchmark: {matched:N0}/{cases.Length * repetitions:N0} decisions matched ({cases.Length} input combinations, {repetitions} repetitions), {watch.Elapsed.TotalMilliseconds / matched:F3} ms/decision mean"));
    }
}
