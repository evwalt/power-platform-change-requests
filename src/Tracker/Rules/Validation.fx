If(
    IsBlank(Trim(RequestTitle)) || IsBlank(Trim(Problem)) || IsBlank(Trim(ProgramArea)),
    "Enter a title, problem, and program area.",
    !(RequestKind = "Production fix" || RequestKind = "Enhancement"),
    "Select a request type.",
    !(Impact in ["High", "Medium", "Low"]) || !(Urgency in ["High", "Medium", "Low"]),
    "Select a valid impact and urgency.",
    Switch(
        CurrentStage,
        "Intake", If(NextStage = "Triage", "", "Move the request to Triage first."),
        "Triage", If(NextStage <> "Pending approval", "Route the request for approval first.",
            If(IsBlank(Trim(Assignee)) || IsBlank(Trim(ApprovalContact)), "Assign an engineer and an approver.", "")),
        "Pending approval", If(NextStage = "Triage", "",
            If(NextStage <> "In progress", "Resolve the approval before starting work.",
                If(!ApprovalRecorded, "Record approval before starting work.", ""))),
        "In progress", If(NextStage <> "Ready for UAT", "Move the request to Ready for UAT after verification.",
            If(!PeerReviewed || !TestsPassed || IsBlank(Trim(UatContact)),
                "Record peer review and passing tests, and assign a UAT reviewer.", "")),
        "Ready for UAT", If(NextStage = "In progress", "",
            If(NextStage <> "Released", "Record UAT or return the request for rework.",
                If(!UatAccepted || IsBlank(Trim(ReleaseReference)),
                    "Record UAT acceptance and a release reference.", ""))),
        "Released", "Open a new request for follow-up work.",
        "Select a valid current stage."
    )
)
