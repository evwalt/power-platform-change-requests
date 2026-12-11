# Status Page WCAG 2.1 AA Audit

## Scope and Evidence

Reviewed December 10, 2026, against Web Content Accessibility Guidelines (WCAG) 2.1 Levels A and AA. The scope covers the local status page at `/`, `/product-registration/`, and `/use-reporting/`, including the link to the comma-separated values (CSV) export. The scope is the web report and its controls. [WCAG 2.1 Recommendation](https://www.w3.org/TR/WCAG21/)

The checks used the generated sample data on macOS 13.7.8, Intel Core i5 (2.3 GHz, x86-64), .NET 10.0.400, and Node 24.21.0. Axe-core 4.14.1 with jsdom reported no structural violations. The minimum static text contrast was 8.31:1. The Playwright 1.55.1 suite ran in Chromium 140.0.7339.186 on the same machine. After the fixes below, `npm run a11y` passed in full. The Safari 18.6 VoiceOver and keyboard checks passed on 2026-12-10, and a Playwright WebKit run is recorded in the [WebKit check](webkit-check.md).

### Rerun the Checks

```sh
npm ci
PLAYWRIGHT_BROWSERS_PATH=.local/playwright npx playwright install chromium
npm run a11y
```

The browser suite renders the report, serves it on a temporary loopback port, and cleans up the server and browser profiles. It checks forward and reverse Tab order, visible focus and outline contrast, keyboard activation, skip link destination and next focus, table scrolling and exit, focus after browser Back and CSV activation, independent table scrolling at 320 Cascading Style Sheets (CSS) pixels, text spacing overrides, 200% Chromium page zoom, and axe-core rules including rendered text contrast. The [VoiceOver and keyboard checklist](voiceover-check.md) covers the screen reader, visible focus, reading order, history behavior, and a visual zoom and reflow check.

## Remediation and Retest

| Finding | Criterion | Change | Retest |
| --- | --- | --- | --- |
| All three documents used the title “Regulatory change requests.” A person switching tabs or navigating browser history had no title cue for the current program. | 2.4.2 Page Titled | Append the active program, including “All programs,” to each document title. | Before the change, reading the generated titles in jsdom reproduced the identical title. After regeneration, the static audit checks the exact title and corresponding selected program on every route. VoiceOver checklist step D verifies the spoken title and selected link. |
| The heading used viewport-relative sizing. With a 16-pixel root size and a 1280 CSS pixel starting viewport, the original stylesheet computes a 48-pixel heading at 100% and an effective 57.6 pixels at 200% (120% of the starting size). | 1.4.4 Resize Text | Use a root-relative heading size of `2.25rem` so that browser zoom can double the text. [WCAG technique F94](https://www.w3.org/WAI/WCAG21/Techniques/failures/F94) | The revised stylesheet computes 36 and 72 effective pixels at the same zoom levels. The Playwright assertion measures the scale and checks layout in Chromium. After the fix, the Chromium 200% page zoom check passed on all three routes. |
| In Chromium, the heading's glyph boxes were taller than its 1.12 line height, so they extended past the heading box. The first Playwright run flagged this as “content does not fit: H1” on all three routes. A later, stricter check (clipped text or overlap) showed the text was not clipped or overlapping at the old value, so this is a margin fix instead of a failure. | 1.4.12 Text Spacing, 1.4.10 Reflow | Change the heading line height from 1.12 to 1.25 in `status.css` so that the line box contains the text. | The layout and text spacing checks pass on all three routes. |
| After Tab moved focus to a link or the results region, Chromium scrolled the element flush with the top of the viewport. The 0.2 rem outline and 0.2 rem offset were clipped above the viewport (at 200% zoom, the `/use-reporting/` link sat at y = -0.09 px). | 2.4.7 Focus Visible | Add `html { scroll-padding: 1rem; }` so that focus scrolling leaves room for the whole outline. | The keyboard checks at 1280 CSS pixels, 320 CSS pixels, and 200% page zoom passed on all three routes. |

Three checks in `scripts/a11y.mjs` were wrong, not the page, and were corrected instead of weakened:

- **Focus outline in the viewport (2.4.7).** The check required the whole focused element to sit inside the viewport. At 320 CSS pixels the results region is taller than the viewport, so it never could. The check now measures the painted outline (outline width plus offset around the element) and requires it inside the viewport, except that a region taller than the viewport may run past the bottom edge. With `scroll-padding` removed, this check fails on the results region at 320 CSS pixels and at 200% zoom.
- **Layout and text spacing.** The check flagged any text box taller than its element, even when the text was visible. It now fails only for text clipped by the element's own overflow, text overlapping unrelated elements, or zero-size or overwide cells. The text spacing override runs as its own check so that a baseline failure is not reported as a spacing failure.
- **Focus after browser Back (2.4.3).** The check waited for a load event and expected `:focus` on the previous link. Chromium restores the page from the back/forward cache without a load event, so Playwright timed out, and it clears `:focus` without that being a failure of WCAG, which does not require restoring it. The check now waits for the restored document, and then the existing next Tab step confirms that keyboard navigation resumes at the following link.

## Success Criteria

**Source review** means the report generator, stylesheet, and generated markup were inspected. **Browser pass** means the Playwright check passed in Chromium 140.0.7339.186. **Pass in Safari VoiceOver** refers to the lettered steps in the [VoiceOver checklist](voiceover-check.md). Open results remain part of the review before a conformance claim.

### Perceivable

| Criterion | Level | Applies? | Implementation or Scope Evidence | Check | Result |
| --- | --- | --- | --- | --- | --- |
| 1.1.1 Non-text Content | A | No | The interface is text with decorative CSS borders and backgrounds. There are no images, icons, or other non-text equivalents to supply. | Source review | N/A |
| 1.2.1 Audio-only and Video-only (Prerecorded) | A | No | No prerecorded audio-only or video-only media. | Source review | N/A |
| 1.2.2 Captions (Prerecorded) | A | No | No prerecorded synchronized media. | Source review | N/A |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | A | No | No prerecorded synchronized media. | Source review | N/A |
| 1.2.4 Captions (Live) | AA | No | No live synchronized media. | Source review | N/A |
| 1.2.5 Audio Description (Prerecorded) | AA | No | No prerecorded video in synchronized media. | Source review | N/A |
| 1.3.1 Info and Relationships | A | Yes | Native landmarks, a heading, a description list for totals, a table caption, and scoped row and column headers carry relationships. | Source review, axe structural rules, manual B and C | Pass in Safari VoiceOver (2026-12-10) |
| 1.3.2 Meaningful Sequence | A | Yes | Document order follows heading, snapshot, totals, filters, download, and table. The table follows row and column order. | Source review, manual B and C | Pass in Safari VoiceOver (2026-12-10) |
| 1.3.3 Sensory Characteristics | A | Yes | Links identify actions with text. Statuses and the current filter also have text or programmatic cues. | Source review | Pass |
| 1.3.4 Orientation | AA | Yes | Responsive page layout and local table scrolling support either orientation. No orientation lock is set. | Source review, manual F | Pass by source review |
| 1.3.5 Identify Input Purpose | AA | No | No fields collect information about the user. | Source review | N/A |
| 1.4.1 Use of Color | A | Yes | Statuses use words. Links are underlined, and the current program link uses heavier type and `aria-current`. | Source review, manual D | Pass by source review |
| 1.4.2 Audio Control | A | No | No audio playback. | Source review | N/A |
| 1.4.3 Contrast (Minimum) | AA | Yes | Text and sampled backgrounds meet 4.5:1 in the static calculation, including current and skip links. | Static computed colors, Chromium axe | Browser pass |
| 1.4.4 Resize Text | AA | Yes | The heading uses a root-relative size. Content containers allow wrapping or table scrolling. | Stylesheet calculation, Playwright at 200% page zoom, manual F | Browser pass after remediation |
| 1.4.5 Images of Text | AA | No | All labels, headings, statuses, and table values are live text. | Source review | N/A |
| 1.4.10 Reflow | AA | Yes | The document uses responsive wrapping. The data table keeps row and column relationships in an independently scrollable region. | Playwright at 320 CSS pixels, manual F | Browser pass |
| 1.4.11 Non-text Contrast | AA | Yes | The author-provided focus outline uses a dark foreground against the surrounding page. Decorative borders carry no controls or state. | Playwright outline contrast at 3:1 minimum, manual A and F | Browser pass |
| 1.4.12 Text Spacing | AA | Yes | Text containers have flexible height. The override sets 1.5× line height, 2× paragraph spacing, 0.12× letter spacing, and 0.16× word spacing. | Playwright at 1280 and 320 CSS pixels | Browser pass |
| 1.4.13 Content on Hover or Focus | AA | No | There are no custom hover or focus popups. The skip link reveals itself when focused. | Source review | N/A |

### Operable

| Criterion | Level | Applies? | Implementation or Scope Evidence | Check | Result |
| --- | --- | --- | --- | --- | --- |
| 2.1.1 Keyboard | A | Yes | Native links are keyboard operable. The results region is tabbable so that arrow keys can scroll the table. | Playwright, manual A and F | Browser pass |
| 2.1.2 No Keyboard Trap | A | Yes | Native Tab and Shift+Tab traverse the links and can leave the table and page. | Playwright in both directions, manual A and F | Browser pass |
| 2.1.4 Character Key Shortcuts | A | No | No author-defined character shortcuts. | Source review | N/A |
| 2.2.1 Timing Adjustable | A | No | The report has no timeout or time-limited interaction. | Source review | N/A |
| 2.2.2 Pause, Stop, Hide | A | No | The snapshot contains no moving, blinking, scrolling, or auto-updating content. | Source review | N/A |
| 2.3.1 Three Flashes or Below Threshold | A | No | No flashing content. | Source review | N/A |
| 2.4.1 Bypass Blocks | A | Yes | A first-focus skip link targets the focusable main landmark. | Source review, Playwright, manual A and B | Browser pass |
| 2.4.2 Page Titled | A | Yes | Each title identifies the report and active program. | Exact generated-title assertions, manual D | Static pass after remediation |
| 2.4.3 Focus Order | A | Yes | DOM order places the skip link first, followed by filters, download, and results. The skip target and browser history behavior are exercised. | Playwright, manual A and D | Browser pass |
| 2.4.4 Link Purpose (In Context) | A | Yes | Link text identifies the skip target, each program, and the download scope and format. | Source review, axe structural rules, manual D | Pass in Safari VoiceOver (2026-12-10) |
| 2.4.5 Multiple Ways | AA | No | There is one report. The other routes are results of selecting a program filter. | Source and route review | N/A |
| 2.4.6 Headings and Labels | AA | Yes | The heading, table caption, navigation label, and results label describe their content or purpose. | Source review, manual B and C | Pass in Safari VoiceOver (2026-12-10) |
| 2.4.7 Focus Visible | AA | Yes | A solid custom outline appears on keyboard focus, and the skip link becomes visible. | Playwright, manual A and F | Browser pass |
| 2.5.1 Pointer Gestures | A | Yes | All authored actions use ordinary links. The table uses native overflow with a keyboard path. | Source review, manual A and F | Pass by source review |
| 2.5.2 Pointer Cancellation | A | Yes | Links use the native click activation behavior. There are no author handlers for pointer down. | Source review | Pass |
| 2.5.3 Label in Name | A | Yes | Link names use their displayed text without an overriding accessible name. | Source review, axe structural rules, manual D | Pass in Safari VoiceOver (2026-12-10) |
| 2.5.4 Motion Actuation | A | No | No motion-based controls. | Source review | N/A |

### Understandable

| Criterion | Level | Applies? | Implementation or Scope Evidence | Check | Result |
| --- | --- | --- | --- | --- | --- |
| 3.1.1 Language of Page | A | Yes | Each document sets `lang="en"`. | Source review, axe structural rules | Pass |
| 3.1.2 Language of Parts | AA | No | The generated sample prose is in English throughout. Program names are proper nouns. | Source and sample review | N/A |
| 3.2.1 On Focus | A | Yes | Links activate explicitly. Focusing a link or results region does not navigate or replace content. | Source review, Playwright, manual A | Browser pass |
| 3.2.2 On Input | A | No | There are no editable inputs. Program links navigate on explicit activation. | Source review | N/A |
| 3.2.3 Consistent Navigation | AA | Yes | All views use the same order and program navigation labels. | Source review, Playwright | Pass by source review |
| 3.2.4 Consistent Identification | AA | Yes | The same components use the same labels and roles across the three views. | Source review, manual B and D | Pass by source review |
| 3.3.1 Error Identification | A | No | There is no user input or validation. | Source review | N/A |
| 3.3.2 Labels or Instructions | A | No | There are no fields that require user input. | Source review | N/A |
| 3.3.3 Error Suggestion | AA | No | There is no user input or validation. | Source review | N/A |
| 3.3.4 Error Prevention (Legal, Financial, Data) | AA | No | The page reads data. It has no transactions, stored user edits, or test submissions. | Source review | N/A |

### Robust

| Criterion | Level | Applies? | Implementation or Scope Evidence | Check | Result |
| --- | --- | --- | --- | --- | --- |
| 4.1.1 Parsing | A | Yes | The output is HTML. The current WCAG 2.1 Recommendation treats this criterion as satisfied for HTML and XML. | Source review and WCAG 2.1 note | Pass |
| 4.1.2 Name, Role, Value | A | Yes | Native links have text names, the current route exposes `aria-current="page"`, and the focusable region has the name “Request results.” | Source review, axe structural rules, manual B and D | Pass in Safari VoiceOver (2026-12-10) |
| 4.1.3 Status Messages | AA | No, by source review | The summary and row statuses are delivered in each full page navigation. There are no in-place updates or authored export notifications. | Source review, manual E confirms route and export behavior | Pass, N/A confirmed in Safari VoiceOver (2026-12-10) |

## Record the Final Review

Record the browser suite output, environment, and VoiceOver observations using the [results table](voiceover-check.md#record-results). For each mismatch, note the criterion, route, keystrokes, expected and observed behavior, fix, and retest. Update the open results after the corresponding check passes.
