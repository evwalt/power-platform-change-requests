var reporting = new Reporting(Path.Combine(AppContext.BaseDirectory, "reporting"));
switch (args)
{
    case ["verify"]:
        var workflow = new Workflow(Path.Combine(AppContext.BaseDirectory, "Rules"));
        await Verification.RunAsync(workflow);
        reporting.Verify();
        break;
    case ["render", var destination]:
        using (var connection = reporting.CreateSample())
        {
            foreach (var (name, route) in StatusPage.Programs)
            {
                var directory = Path.Combine(destination, route.Trim('/'));
                Directory.CreateDirectory(directory);
                File.WriteAllText(Path.Combine(directory, "index.html"),
                    StatusPage.Render(reporting.Read(connection, name), name));
            }
            File.WriteAllBytes(Path.Combine(destination, "status.csv"), StatusPage.ToCsv(reporting.Read(connection)));
            File.Copy(Path.Combine(AppContext.BaseDirectory, "wwwroot", "status.css"),
                Path.Combine(destination, "status.css"), overwrite: true);
            Console.WriteLine("Status report: generated all-program and program views, and status.csv");
        }
        break;
    default:
        Console.Error.WriteLine("Usage: Tracker verify | render <destination>");
        Environment.ExitCode = 2;
        break;
}
