If(
    !(Impact in ["High", "Medium", "Low"]) || !(Urgency in ["High", "Medium", "Low"]),
    "Unrated",
    If(
        Impact = "High" && Urgency = "High", "P1",
        Impact = "High" || Urgency = "High" || (Impact = "Medium" && Urgency = "Medium"), "P2",
        "P3"
    )
)
