# WebKit Accessibility Check

Run December 10, 2026, on macOS 13.7.8 with Playwright 1.55.1 and its WebKit build (reported as 26.0, `webkit_mac13_special-2140`). The check repeats the Chromium audit and the automatable parts of the [VoiceOver and keyboard checklist](voiceover-check.md) in WebKit. It does not replace the VoiceOver pass.

## How to Run

```sh
A11Y_BROWSER=webkit PLAYWRIGHT_BROWSERS_PATH=~/Library/Caches/ms-playwright node scripts/a11y.mjs <rendered-site-dir>
```

`A11Y_BROWSER` accepts `chromium` (the default) or `webkit`. In WebKit, the script maps Tab and Shift+Tab to Alt+Tab and Alt+Shift+Tab because macOS WebKit skips links on plain Tab. The WebKit summary marks the 200% page zoom check as skipped because Playwright has no profile-level page zoom setting for WebKit.

## Results by Checklist Step

| Step | Result | Evidence |
| --- | --- | --- |
| A. Keyboard order and skip link | Pass | On all three routes, Alt+Tab visited Skip to request status, All programs, Product Registration, Use Reporting, Download all requests (CSV), and Request results, and then left the page (focus on body). The next Alt+Tab wrapped to the skip link. The suite's forward, reverse, skip link (focus moves to `main`, next stop All programs), and visible outline checks passed at 1280 and 320 CSS pixels. Plain Tab stopped only on Request results, which confirms the Option requirement. |
| B. Landmarks and reading order | Pass | The accessibility snapshot shows `main`, `navigation "Filter by program area"`, `region "Request results"`, and `heading "Regulatory change requests" [level=1]`, in the order heading, snapshot date, three term and definition pairs (Open requests 3, Overdue requests 2, Ready for UAT 1 on all programs), navigation, download link, and table. Every number sits directly after its label. |
| C. Table headers | Pass | `table "Change requests by priority"` has a caption, seven `columnheader` cells (Request, Program area, Stage, Priority, SLA target (UTC), Tests passed, Latest UAT), and a `rowheader` per row ("CR-101 Correct duplicate amended report totals"). CR-101 has cells Use Reporting, Released Release 2026.12.1, and Accepted. CR-103 has Pending. |
| D. Link names | Pass | Link names are Skip to request status, All programs, Product Registration, Use Reporting, and Download all requests (CSV). `aria-current="page"` is on the matching link on each route. Titles are "Regulatory change requests \| All programs", "\| Product Registration", and "\| Use Reporting". Product Registration lists CR-102 and CR-104. |
| D. Focus after Back | Known Playwright WebKit difference | After Product Registration and then Back, the first Alt+Tab landed on the skip link. A manual Safari check reached Use Reporting. The script reports Back focus separately, accepts the skip-link result in WebKit, and still requires Use Reporting in Chromium. |
| E. Updates and export | Not verified in WebKit | Pressing Enter on Download all requests (CSV) navigated without a Playwright `download` event within 4 seconds. The link has no `download` attribute and the server sends no attachment header, so WebKit can open the CSV inline instead of downloading it. Chromium receives `status.csv` with the expected header row. In Safari 18.6, the manual VoiceOver check passed (2026-12-10, [results](voiceover-check.md#record-results)). The static page has no in-page updates. |
| F. 320 CSS pixel reflow and spacing | Pass | At 320 CSS pixels, the document width is 320 and only the table scrolls (scroll width 832, client width 288) on all routes. The layout and text spacing checks passed at 320 and 1280. Keyboard order passed at 320, including arrow scrolling of the table. |
| F. 200% zoom | Not run | Playwright cannot set WebKit page zoom. Use Safari View > Zoom In by hand. |

## Violations

- axe-core 4.14.1 reported no WCAG 2.0 or 2.1 A and AA violations in WebKit, and the rendered text contrast check passed.

## What WebKit Cannot Show

- Actual VoiceOver speech, rotor contents, VO+C and VO+R header announcements, and the wording VoiceOver uses for current page, heading level, and link.
- Step E announcements, such as any Safari download prompt or where VoiceOver focus lands after a download.
- Safari itself. Playwright's WebKit is close to Safari but is not the shipping browser, and "Press Tab to highlight each item" behavior is only approximated by Alt+Tab.
- Safari zoom to 200% and Chrome DevTools responsive mode, which the checklist names.

## Accessibility Snapshot Notes

The snapshots expose the totals as `term` and `definition` nodes with no list wrapper, so confirm in VoiceOver that each number is still read with its label (step B).
