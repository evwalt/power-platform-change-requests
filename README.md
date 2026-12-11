# Regulatory Change Tracker

Regulatory Change Tracker is a Microsoft Power Platform solution for tracking and approving production change requests on a departmental application team. It models the request lifecycle from intake through triage, approval, engineering verification, program user acceptance testing (UAT), and release, with Dataverse tables, model-driven and canvas Power Apps, Power Fx rules, Power Automate flow definitions, and SQL and Data Analysis Expressions (DAX) reporting.

## Overview

The example request corrects duplicate totals after a monthly pesticide-use report is amended. The repository runs on sample records for that program.

| Component | What is here |
| --- | --- |
| Dataverse and model-driven Power Apps | [Table, choice, lookup, form, view, sitemap, and business rule definitions](power-platform/dataverse.json), plus an offline-packed unmanaged solution. |
| Canvas Power Apps | [Transition review screen and app formulas](power-platform/canvas). The screen previews evidence gates, priority, and target hours. |
| Power Fx and C# | [Shared formulas](src/Tracker/Rules) run in the Microsoft Power Fx interpreter with approval rejection, skipped stages, missing evidence, and UAT rework exercises. |
| Power Automate | [Approval routing and UAT notification definitions](power-platform/flow) with Dataverse, Approvals, and Outlook actions. |
| Reporting | [SQLite schema, view, and bound report query](reporting), a local HTML/CSS status report, comma-separated values (CSV) export, and DAX measure definitions. |
| Testing and release | [Test plan](docs/test-plan.md), [program staff UAT script](docs/uat-script.md), and [peer-review checklist](docs/peer-review.md). |
| Salesforce | [DX source](salesforce) for a custom object and a release gate, checked with offline source conversion and Apex syntax parsing. |

## Architecture

- **Requests:** each change request is a Dataverse record with its program, impact, urgency, and priority. The model-driven app defines the change queue view, and Power Fx derives target hours from priority.
- **Workflow gates:** Power Fx rules evaluate a proposed stage change (triage, approval, peer review, UAT, release) against the evidence that stage requires. The canvas transition review screen evaluates a transition from reviewer-supplied evidence and displays the decision.
- **Approvals and notifications:** Power Automate flow definitions specify approval routing to reviewers and the UAT handoff email to program staff.
- **Release:** a release record captures what changed and how to roll it back, and several requests can link to one release.
- **Reporting:** a SQL view rolls up tests and the current UAT signoff per request and feeds the local status page and its CSV export. The DAX measures run on that CSV once it is imported into Power BI Desktop.

## Design Decisions

- Approval authorizes an engineer to work. UAT records the program's decision about a specific test round. Release records what changed and how to roll it back. A failed review or rejection returns the request for rework.
- Dataverse relationships keep test cases and signoffs with the request and allow several requests to link to a release. The SQLite view aggregates tests and joins the latest signoff for the current UAT round so that a superseded acceptance never appears as the current decision.
- Power Fx validates a proposed transition from explicit inputs. The canvas source uses the same expressions as the .NET harness so that the benchmark exercises the rule logic shown in the screen. The screen does not collect authority to advance a record.
- The service-level agreement (SLA) example uses elapsed UTC hours from submission to release. Policy assigns the priority and target, and SQL derives the due time and SLA category.
- The status page has a skip link, heading and landmark structure, text statuses, table headers, visible focus styles, and a separately scrollable table. Program-specific browser titles identify the current view in tabs and history. The [Web Content Accessibility Guidelines (WCAG) 2.1 AA audit](docs/wcag-2.1-aa.md) records the criteria, remediation, and retest.

## Getting Started

### Prerequisites

.NET 10, Node 24, and Python 3. The scripts look for the SDK in `~/.dotnet` and on the path. Use the Node version configured in nvm.

### Run

```sh
scripts/dev_up.sh
```

Open `http://127.0.0.1:5186/`. The report includes program filters and a downloadable `status.csv`, generated from an in-memory SQLite snapshot of the sample data. Run `scripts/dev_down.sh` in a second terminal, or press Ctrl+C in the first terminal. Set `STATUS_PORT` on startup to use a different port.

### Test

```sh
scripts/measure.sh
```

This runs the cached Power Fx evaluator, verifies SQL on SQLite, regenerates the site, and runs structural checks and static text contrast checks. For the Chromium keyboard, layout, and rendered contrast checks, run:

```sh
npm ci
PLAYWRIGHT_BROWSERS_PATH=.local/playwright npx playwright install chromium
npm run a11y
```

Use the [macOS VoiceOver and Keyboard Check](docs/voiceover-check.md) to verify announcements and behavior in Safari and to record the results.

### Import Into a Power Apps Developer Environment

1. Sign up for the Power Apps Developer Plan with a work or school account. Since November 15, 2026, signup alone no longer provisions a developer environment. Ask the tenant administrator for a managed developer environment with Dataverse and the required Power Apps premium use rights, or use a standard trial environment with Dataverse. [Create a developer environment](https://learn.microsoft.com/power-platform/developer/create-developer-environment), [Developer Plan and licensing](https://learn.microsoft.com/power-platform/developer/plan)
2. Use the existing `dist/RegulatoryChangeTracker_unmanaged.zip`, or build it from this checkout.

   ```sh
   export PATH="$HOME/.dotnet:$PATH"
   dotnet tool install --tool-path ~/.local/share/pac Microsoft.PowerApps.CLI.Tool --version 2.16.1
   scripts/pack_solution.sh
   ```

   `scripts/pack_solution.sh` calls the Microsoft SolutionPackager library shipped inside the pinned Power Platform CLI (PAC) tool, and then extracts the archive again to verify its contents. The equivalent `pac` command is below; run it in a shell where PAC can create `~/Library/Application Support/Microsoft/PowerAppsCli`. [PAC solution commands](https://learn.microsoft.com/power-platform/developer/cli/reference/solution)

   ```sh
   python3 scripts/emit_solution.py .local/pac-source
   DOTNET_ROOT="$HOME/.dotnet" ~/.local/share/pac/pac solution pack \
     --folder .local/pac-source --zipfile dist/RegulatoryChangeTracker_unmanaged.zip --packagetype Unmanaged
   ```

3. In [Power Apps Maker](https://make.powerapps.com/), select the developer environment from the environment picker. Open **Solutions > Import solution > Browse**, select the ZIP, choose **Next**, review the details, and choose **Import**. Once the import completes, choose **Publish all customizations** within that test environment. Open the solution and play **Regulatory Change Tracker**. [Microsoft solution import](https://learn.microsoft.com/power-apps/maker/data-platform/import-update-export-solutions/)
4. Follow [Power Platform Setup and Smoke Test](docs/power-platform.md) to verify the app and author the native business rules, canvas controls, and two flows from their source. Use the test plan before enabling flows for other staff. If the ZIP fails to import, the setup guide gives the Maker rebuild steps and the source holds the required schema names and numeric choice IDs.
5. For the report spec, download the generated CSV and follow the [Power BI instructions](reporting/README.md). Power BI Desktop requires Windows. [Power BI Desktop requirements](https://learn.microsoft.com/power-bi/fundamentals/desktop-get-the-desktop)

## Results

Recorded on macOS 13.7.8, Intel Core i5 (2.3 GHz, x86-64), .NET SDK 10.0.400, and Node 24.21.0. The benchmark reuses compiled expressions, includes building the input record and evaluating all three rules, and excludes build, compilation warm-up, the database, and network.

```text
Canvas Power Fx source: PASS (matches interpreter inputs)
Power Fx workflow: PASS (intake, approval, peer review, UAT, release, and rework)
Power Fx benchmark: expected decisions matched, 0.370 ms/decision mean
SQLite reporting: PASS (rollup, current-round UAT, bound filters, SLA boundaries, foreign keys; SQLite 3.53.3)
Status report (generated files): PASS (page titles, program filters, and CSV)
axe-core 4.14.1 via jsdom: PASS (no structural violations; minimum static text contrast 8.31:1)
Chromium 140.0.7339.186; axe-core 4.14.1
Keyboard: PASS (forward/reverse order, focus, skip, table scrolling, focus return, filters, Back, CSV)
Layout: PASS (320 CSS px reflow, text spacing, 200% page zoom at 640 CSS px)
Contrast: PASS (axe reported no WCAG violations; minimum text 7.74:1, focus outline 6.07:1)
```

`npm run a11y` first failed 11 browser checks, some from checks that were too strict. The fixes were a tight heading line height (1.4.12 and 1.4.10, later shown by a stricter check to be a margin fix) and a focus outline clipped at the top of the viewport (2.4.7), and the page now passes. See the [WCAG audit](docs/wcag-2.1-aa.md). The status page retest verified the active program in both the document title and program navigation on every view. Timings come from the local Power Fx interpreter.

## Roadmap

- Import the solution into a Dataverse environment and run the smoke test. Author the canvas screen, business rules, and flows in Maker from their source, and then publish the app and activate live connections and flows.
- Evaluate Dynamics 365 licensing and configuration for deployment.
- Add server-side cross-table transition enforcement, concurrency-safe dispatch, mailbox delivery checks, and live synchronization into reporting.
- Build and publish the Power BI report from the DAX measure specification.
- Deploy the Salesforce source to an org and run the Apex tests.
- Run program staff UAT with the UAT script.
- Complete the Safari VoiceOver checklist and record the remaining WCAG results.

## Repository Structure

```text
power-platform/   Dataverse definitions, canvas app source, and Power Automate flow definitions
src/Tracker/      C# Power Fx harness, shared rules, and the status page
reporting/        SQLite schema, reporting view and query, and DAX measures
salesforce/       Salesforce DX custom object and Apex release gate
docs/             Test plan, UAT script, peer review, Power Platform setup, and accessibility audit
scripts/          Run, measure, pack, and verify scripts
```
