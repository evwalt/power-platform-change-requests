using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Runtime.Loader;
using Microsoft.Crm.Tools.SolutionPackager;

if (args is not [var pacDirectory, var action, var folder, var archive]
    || action is not ("pack" or "extract"))
{
    Console.Error.WriteLine("Usage: SolutionPacker <pac directory> <pack|extract> <source directory> <archive>");
    return 2;
}

AssemblyLoadContext.Default.Resolving += (context, name) =>
{
    var path = Path.GetFullPath(Path.Combine(pacDirectory, name.Name + ".dll"));
    return File.Exists(path) ? context.LoadFromAssemblyPath(path) : null;
};

RunPackager(action, folder, archive);
return 0;

// Register the PAC assembly resolver before JIT resolves this method's types.
[MethodImpl(MethodImplOptions.NoInlining)]
static void RunPackager(string action, string folder, string archive)
{
    var arguments = new PackagerArguments
    {
        Action = action == "pack" ? CommandAction.Pack : CommandAction.Extract,
        Folder = Path.GetFullPath(folder),
        PathToZipFile = Path.GetFullPath(archive),
        PackageType = SolutionPackageType.Unmanaged,
        ErrorLevel = TraceLevel.Info,
        DisableTelemetry = true
    };
    new SolutionPackager(arguments).Run(Array.Empty<string>());
}
