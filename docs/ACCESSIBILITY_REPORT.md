# DEV-011 accessibility report

Test scope includes the public routes, header navigation, gallery dialog, booking step focus, course syllabus and mobile menu. Playwright uses reduced-motion emulation. axe ran its WCAG 2.2 AA rule set on the populated public pages. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Baseline

The first axe pass identified a serious accessible-name mismatch on the text home link on 10 of 10 pages. Nine routes included colour contrast nodes that axe marked for manual review. The shared header now derives the name from its visible text or supplies a label when a logo replaces it.

## Retest

Chromium axe reported zero automated violations across 10 public routes after the fix. Nine reported contrast items for manual review. Chromium and Firefox verified skip-link activation, keyboard gallery close and focus return, and touch navigation. Chromium also verified focus on the new booking step and keyboard operation of the course syllabus.

## Manual acceptance

Review the remaining axe incomplete entries, voice-control naming, screen-reader reading order and announcements, real-device Safari keyboard settings, high-contrast modes, zoom and touch use. These local results cover the tested fixtures and do not determine full WCAG conformance.

Raw browser evidence is written to `test-results/browser`. See [test execution](TEST_EXECUTION_REPORT.md) for the final run.
