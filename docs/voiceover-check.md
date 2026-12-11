# macOS VoiceOver and Keyboard Check

Allow 20 minutes. Open the report in Safari for the VoiceOver and keyboard pass. Record the words you hear and the behavior you observe. Announcement order and punctuation can vary by VoiceOver verbosity.

## Set Up (2 Minutes)

- [ ] Run `scripts/dev_up.sh` and open `http://127.0.0.1:5186/` in Safari. In **Safari > Settings > Advanced**, enable **Press Tab to highlight each item on a webpage**. Keep VoiceOver off for step A.
- [ ] Record the date, macOS and Safari versions, and source revision in [Record Results](#record-results). In the steps below, **VO** means Control+Option or your configured VoiceOver modifier. Command+F5 toggles VoiceOver. Use Fn with F5 if your keyboard requires it.

## A. Keyboard Order and Skip Link (3 Minutes)

- [ ] From a fresh page, move focus into the web content and press Tab. Expect **Skip to request status**, **All programs**, **Product Registration**, **Use Reporting**, **Download all requests (CSV)**, and **Request results**, in that order. Each stop has a visible dark outline. Tabbing alone leaves the current program and page unchanged.
- [ ] From **Request results**, press Shift+Tab. Expect focus to return to **Download all requests (CSV)**. Continue backward to the skip link and out of the page. Traverse forward again and press Tab past **Request results**. Expect browser focus to leave the table and continue into browser controls or wrap.
- [ ] Focus the skip link and press Return. Expect focus to move to the main content near the heading. Press Tab and expect **All programs**. Check 2.1.1, 2.1.2, 2.4.1, 2.4.3, 2.4.7, and 3.2.1.

## B. Landmarks and Reading Order (3 Minutes)

- [ ] Turn VoiceOver on. Press VO+U to open the rotor. Use Left and Right Arrow to switch to **Landmarks** and Up and Down Arrow to inspect entries. Expect **Main**, **Filter by program area** as navigation, and **Request results** as a named region. In **Headings**, expect **Regulatory change requests**, heading level 1. Press Return on the heading.
- [ ] Press VO+Right Arrow through the report, interacting with grouped items with VO+Shift+Down Arrow as needed. Expect the heading, the sample snapshot date, **Open requests, 3**, **Overdue requests, 2**, **Ready for UAT, 1**, the program navigation, the download link, and the results table, in that order. Confirm that each number can be associated with its label. Check 1.3.1, 1.3.2, 2.4.1, 2.4.6, and 4.1.2.

## C. Table Header Associations (3 Minutes)

- [ ] In the rotor's **Tables** category, select **Change requests by priority** and press Return. Expect a table with that caption and seven data columns. At the table, press VO+Shift+Down Arrow to interact if VoiceOver groups it. Use VO+Right Arrow and VO+Down Arrow to navigate cells. If necessary, toggle table grouping with VO+Command+=.
- [ ] Find **CR-101, Correct duplicate amended report totals**. In that row, verify **Program area / Use Reporting**, **Stage / Released**, and **Latest UAT / Accepted**. If VoiceOver reads only a value while moving, use VO+C for the column header and VO+R for the row header. Move to **CR-103** and check **Latest UAT / Pending**. Expect the row identity to change and the column association to stay meaningful. Press VO+Shift+Up Arrow to leave the table. Check 1.3.1, 1.3.2, and 2.4.6. [Apple VoiceOver table commands](https://support.apple.com/guide/voiceover/mchlp2723/mac)

## D. Link Names and Focus Return (3 Minutes)

- [ ] In the rotor's **Links** category, listen for **Skip to request status**, **All programs**, **Product Registration**, **Use Reporting**, and **Download all requests (CSV)**, each identified as a link. On the initial page, verify that VoiceOver identifies **All programs** as the current page. Use VO+Space to activate **Product Registration**. Expect a new document. Press VO+F2 to hear the window title and check that it includes **Regulatory change requests** and **Product Registration**. Check that **Product Registration** is now the current link and that the table contains **CR-102** and **CR-104**.
- [ ] Use Command+[ for Back. Check whether focus returns to **Product Registration** on the all-program view. Press Tab and note whether **Use Reporting** is next. Activate **Use Reporting** and verify its title and current-link state. Confirm that the bold current link remains distinguishable. Check 1.4.1, 2.4.2, 2.4.3, 2.4.4, 2.5.3, 3.2.4, and 4.1.2.

## E. Full Page Updates and Export (2 Minutes)

- [ ] Activate **All programs**, and then switch to **Product Registration** again. Expect a page navigation with a new title and current link. Read the totals and results in the new document. Observe whether any report content changes in place while keyboard focus remains on the same element. Record any announcement and where it came from.
- [ ] Activate **Download all requests (CSV)**. Expect Safari to handle the download. Record any browser announcement or download prompt and where focus lands afterward. If Safari displays a prompt, dismiss or complete it and record whether you can reach the report and resume from the link. Verify that there is no authored in-page status message. Record whether 4.1.3 remains inapplicable based on both actions.

## F. Zoom, Reflow, and Spacing (4 Minutes)

- [ ] Turn VoiceOver off. In Chrome, open the report and set **Zoom** to **200%** from the browser menu. Verify the heading, totals, filters, and export remain legible and operable. Turn zoom back to 100% and inspect the report in Chrome DevTools responsive mode at **320 CSS pixels**. Verify that only the table needs horizontal scrolling and that the final **Latest UAT** column is reachable. Tab to **Request results**, use Right and Left Arrow, and press Shift+Tab back to the download link. Check that the focus outline is visible at each stop. Rotate the viewport or swap its width and height and observe that the report remains operable.
- [ ] In DevTools **Console**, apply the spacing override below. Check that the heading, summary, links, and table cells still fit without text covering adjacent content. Tab through the links again. Reload to remove the override. Check 1.3.4, 1.4.4, 1.4.10, 1.4.11, 1.4.12, 2.1.1, and 2.4.7.

```js
document.head.append(Object.assign(document.createElement('style'), {
  textContent: '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }',
}));
```

## Record Results

Fill in the table with Pass, Fail, or Pending. For each failure, capture the route, steps, spoken words or visual behavior, and a screenshot or recording if useful. Record fixes and retests in the [audit](wcag-2.1-aa.md). Run `scripts/dev_down.sh` when finished.

| Date, Reviewer, and Revision | macOS, Safari, and Chrome Versions | Playwright Command and Result |
| --- | --- | --- |
| 2026-12-10, Evan Walter, a5049b9 | macOS 13.7.8, Safari 18.6 | `npm run a11y` passed in Chromium 140; `A11Y_BROWSER=webkit node scripts/a11y.mjs` passed except focus after Back (see [WebKit check](webkit-check.md)) |

| Step | Result | Observed Announcement or Behavior | Criterion and Follow-up |
| --- | --- | --- | --- |
| A. Keyboard and skip link | Pass | Option+Tab order and skip link matched the expected sequence; focus outline visible at each stop. | No follow-up |
| B. Landmarks and reading order | Pass | Landmarks, heading, and reading order as expected; each total read with its label. | No follow-up |
| C. Table headers | Pass | Cells read with their column and row headers. | No follow-up |
| D. Link names and focus return | Pass | Link names and current program as expected. After Back, Option+Tab returned to Use Reporting, so the WebKit automation result does not reproduce in Safari. | No follow-up |
| E. Navigation and export updates | Pass | Program switches loaded a new page with no in-place updates; the CSV download left the link reachable. | No follow-up |
| F. Zoom, reflow, and spacing | Pass | At 200% zoom the heading, totals, filters, and download link stayed legible and operable. | No follow-up |
