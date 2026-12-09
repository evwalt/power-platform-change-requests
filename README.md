# Regulatory change tracker

A portfolio project for a departmental application team. Its example is a production request to correct duplicate totals after a monthly pesticide-use report is amended. The tracker models intake, triage, approval, engineering verification, program UAT, and release. It uses synthetic records and has no users.

| Component | What is here |
| --- | --- |
| Dataverse and model-driven Power Apps | [Table, choice, lookup, form, view, sitemap, and business rule definitions](power-platform/dataverse.json), plus an offline-packed unmanaged solution. |
| Canvas Power Apps | [Transition review screen and app formulas](power-platform/canvas). The screen previews evidence gates, priority, and target hours. |
| Power Fx and C# | [Shared formulas](src/Tracker/Rules) run in the Microsoft Power Fx interpreter with approval rejection, skipped stages, missing evidence, and UAT rework exercises. |
| Power Automate | [Approval routing and UAT notification definitions](power-platform/flow) with Dataverse, Approvals, and Outlook actions. |
| Reporting | [SQLite schema, view, and bound report query](reporting), a local HTML/CSS status report, CSV export, and DAX measure definitions. |
| Testing and release | [Test plan](docs/test-plan.md), [program staff UAT script](docs/uat-script.md), and [peer-review checklist](docs/peer-review.md). |
| Salesforce | [DX source](salesforce) for a custom object and a release gate, checked with offline source conversion and Apex syntax parsing. |

## Run locally

Requires .NET 10, Node 24, and Python 3. The scripts look for the SDK in `~/.dotnet` and on the path. Use the Node version configured in nvm.

```sh
scripts/dev_up.sh
```

Open `http://127.0.0.1:5186/`. The report includes program filters and a downloadable `status.csv`. It is generated from a real, in-memory SQLite snapshot of synthetic data. Run `scripts/dev_down.sh` in a second terminal, or press Ctrl+C in the first terminal. Set `STATUS_PORT` on startup to use a different port.

```sh
scripts/measure.sh
```

This runs the cached Power Fx evaluator, verifies SQL on SQLite, regenerates the site, and runs axe and text contrast checks. For an HTTP pass while the report is running, use `STATUS_ORIGIN=http://127.0.0.1:5186 npm run audit:accessibility`.

## Design decisions

- Approval authorizes an engineer to work. UAT records the program's decision about a specific test round. Release records what changed and how to roll it back. A failed review or rejection returns the request for rework.
- Dataverse relationships keep test cases and signoffs with the request and allow several requests to link to a release. The SQLite view aggregates tests and joins the latest signoff for the current UAT round so that a superseded acceptance never appears as the current decision.
- Power Fx validates a proposed transition from explicit inputs. The canvas source uses the same expressions as the .NET harness so that the benchmark exercises the rule logic shown in the screen. The screen does not collect authority to advance a record.
- The SLA example uses elapsed UTC hours from submission to release. Policy assigns the priority and target, and SQL derives the due time and SLA category.
- The status page uses a skip link, heading and landmark structure, text statuses, table headers, visible focus styles, and a separately scrollable table. The automated checks target WCAG 2.1 A/AA rules axe can exercise in jsdom. The script separately checks static text contrast at 4.5:1. Browser reflow, keyboard behavior, and VoiceOver checks are in the test plan. [WCAG 2.1](https://www.w3.org/TR/WCAG21/)

## Measured results

Recorded on macOS 13.7.8, Intel Core i5 (2.3 GHz, x86-64), .NET SDK 10.0.400, and Node 24.21.0. The benchmark reuses compiled expressions, includes building the input record and evaluating all three rules, and excludes build, compilation warm-up, the database, and network.

```text
Canvas Power Fx source: PASS (matches interpreter inputs)
Power Fx workflow: PASS (intake, approval, peer review, UAT, release, and rework)
Power Fx benchmark: 3,200/3,200 decisions matched (32 input combinations, 100 repetitions), 0.370 ms/decision mean
SQLite reporting: PASS (rollup, current-round UAT, bound filters, SLA boundaries, foreign keys; SQLite 3.53.3)
Status report (generated files): PASS (program filters and CSV)
axe-core 4.14.1 via jsdom: PASS (0 violations on all status pages; structural rules, with separate text contrast checks)
```

The HTTP audit also passed for the three program views and CSV. These timings are local interpreter measurements.

## Import into a Power Apps Developer environment

1. Sign up for the Power Apps Developer Plan with a work or school account. Since November 15, 2026, signup alone no longer provisions a developer environment. Ask the tenant administrator for a managed developer environment with Dataverse and the required Power Apps premium use rights, or use a standard trial environment with Dataverse. [Create a developer environment](https://learn.microsoft.com/power-platform/developer/create-developer-environment), [Developer Plan and licensing](https://learn.microsoft.com/power-platform/developer/plan)
2. Use the existing `dist/RegulatoryChangeTracker_unmanaged.zip`, or build it from this checkout.

   ```sh
   export PATH="$HOME/.dotnet:$PATH"
   dotnet tool install --tool-path ~/.local/share/pac Microsoft.PowerApps.CLI.Tool --version 2.16.1
   scripts/pack_solution.sh
   ```

   The PAC install succeeded locally. Its command wrapper hit a sandbox permission error trying to create `~/Library/Application Support/Microsoft/PowerAppsCli`. The build script uses the same Microsoft SolutionPackager library shipped inside the pinned local PAC tool and verifies the contents after packing and extracting again. On a shell where PAC can initialize normally, the equivalent packing command is below. The archive's first tenant import is pending. [PAC solution commands](https://learn.microsoft.com/power-platform/developer/cli/reference/solution)

   ```sh
   python3 scripts/emit_solution.py .local/pac-source
   DOTNET_ROOT="$HOME/.dotnet" ~/.local/share/pac/pac solution pack \
     --folder .local/pac-source --zipfile dist/RegulatoryChangeTracker_unmanaged.zip --packagetype Unmanaged
   ```

3. In [Power Apps Maker](https://make.powerapps.com/), select the developer environment from the environment picker. Open **Solutions > Import solution > Browse**, select the ZIP, choose **Next**, review the details, and choose **Import**. Once the import completes, choose **Publish all customizations** within that test environment. Open the solution and play **Regulatory Change Tracker**. [Microsoft solution import](https://learn.microsoft.com/power-apps/maker/data-platform/import-update-export-solutions/)
4. Follow [Power Platform setup and smoke test](docs/power-platform.md) to verify the app and author the native business rules, canvas controls, and two flows from their source. Use the test plan before enabling flows for other staff. If the ZIP fails to import, the setup guide gives the Maker rebuild steps and the source holds the required schema names and numeric choice IDs.
5. For the report spec, download the generated CSV and follow the [Power BI instructions](reporting/README.md). Power BI Desktop requires Windows. [Power BI Desktop requirements](https://learn.microsoft.com/power-bi/fundamentals/desktop-get-the-desktop)

## Not built

- Live Dataverse import and smoke test, Dynamics 365 product licensing or configuration, canvas app binary, live connections, and activated business rules or flows.
- Server-side cross-table transition enforcement, concurrency-safe dispatch, mailbox delivery verification, and live synchronization into reporting.
- Power BI Desktop report or published dataset. The DAX measure specification still needs a Power BI run.
- Salesforce org deployment and Apex runtime test results.
- Program staff UAT or a full WCAG conformance assessment. Chrome headless exited during startup, and the Firefox control extension was unpaired. Browser and assistive technology verification remain.
