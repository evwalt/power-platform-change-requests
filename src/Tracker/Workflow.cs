using Microsoft.PowerFx;
using Microsoft.PowerFx.Types;

record RequestInput
{
    public string RequestTitle { get; init; } = "Correct pesticide application totals";
    public string Problem { get; init; } = "Amended monthly reports are counted twice.";
    public string ProgramArea { get; init; } = "Use Reporting";
    public string RequestKind { get; init; } = "Production fix";
    public string Impact { get; init; } = "High";
    public string Urgency { get; init; } = "High";
    public string CurrentStage { get; init; } = "Intake";
    public string NextStage { get; init; } = "Triage";
    public string Assignee { get; init; } = "Engineer";
    public string ApprovalContact { get; init; } = "approval@example.test";
    public string UatContact { get; init; } = "program@example.test";
    public string ReleaseReference { get; init; } = "2026.12.1";
    public bool ApprovalRecorded { get; init; }
    public bool PeerReviewed { get; init; }
    public bool TestsPassed { get; init; }
    public bool UatAccepted { get; init; }

    public RecordValue ToRecord() => FormulaValue.NewRecordFromFields(
        Text(nameof(RequestTitle), RequestTitle), Text(nameof(Problem), Problem),
        Text(nameof(ProgramArea), ProgramArea), Text(nameof(RequestKind), RequestKind),
        Text(nameof(Impact), Impact), Text(nameof(Urgency), Urgency),
        Text(nameof(CurrentStage), CurrentStage), Text(nameof(NextStage), NextStage),
        Text(nameof(Assignee), Assignee), Text(nameof(ApprovalContact), ApprovalContact),
        Text(nameof(UatContact), UatContact), Text(nameof(ReleaseReference), ReleaseReference),
        Flag(nameof(ApprovalRecorded), ApprovalRecorded), Flag(nameof(PeerReviewed), PeerReviewed),
        Flag(nameof(TestsPassed), TestsPassed), Flag(nameof(UatAccepted), UatAccepted));

    private static NamedValue Text(string name, string value) => new(name, FormulaValue.New(value));
    private static NamedValue Flag(string name, bool value) => new(name, FormulaValue.New(value));
}

sealed record Decision(string Validation, string Priority, int SlaHours);

sealed class Workflow(string rulePath)
{
    private readonly RecalcEngine engine = new();
    private IExpressionEvaluator? validation;
    private IExpressionEvaluator? priority;
    private IExpressionEvaluator? slaHours;

    public async Task<Decision> EvaluateAsync(RequestInput input)
    {
        var record = input.ToRecord();
        validation ??= Compile("Validation", record.Type);
        priority ??= Compile("Priority", record.Type);

        var message = (await validation.EvalAsync(CancellationToken.None, record) as StringValue)?.Value
            ?? throw new InvalidOperationException("Validation did not return text.");
        var rank = await priority.EvalAsync(CancellationToken.None, record) as StringValue
            ?? throw new InvalidOperationException("Priority did not return text.");

        var priorityRecord = FormulaValue.NewRecordFromFields(new NamedValue("Priority", rank));
        slaHours ??= Compile("SlaHours", priorityRecord.Type);
        var hours = await slaHours.EvalAsync(CancellationToken.None, priorityRecord);
        return hours switch
        {
            DecimalValue value => new Decision(message, rank.Value, (int)value.Value),
            NumberValue value => new Decision(message, rank.Value, (int)value.Value),
            _ => throw new InvalidOperationException("SLA did not return a number.")
        };
    }

    private IExpressionEvaluator Compile(string name, RecordType type)
    {
        var check = engine.Check(File.ReadAllText(Path.Combine(rulePath, name + ".fx")), type, new ParserOptions { MaxExpressionLength = 4096 });
        check.ThrowOnErrors();
        return check.GetEvaluator();
    }
}
