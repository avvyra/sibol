# SIBOL QA guide

`Test-Cases.csv` is a manual QA matrix, and `Defect-Log.csv` tracks failures through retest. The matrix uses common software testing practices: named cases, expected results, severity, evidence and release gates. The accessibility checks are informed by [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/); this is not an accessibility certification. Teacher review and school approval are separate from software QA.

## Import to Google Sheets

1. Create a Google spreadsheet. Use **File → Import → Upload** and select `Test-Cases.csv`.
2. Choose **Insert new sheet(s)**, set the separator to **Comma**, and rename the tab `Test Cases`. Freeze row 1 and enable a filter.
3. Import `Defect-Log.csv` the same way; rename that tab `Defects`. It includes one previously observed issue marked **Needs Retest**. Keep the live spreadsheet private; the repository contains templates, not student records.
4. Add a dropdown to `Status` in `Test Cases`: `Not Run`, `Pass`, `Fail`, `Blocked`, `N/A`. Duplicate the tab for each major build or device pass, or add separate rows per environment. Record the build using `git rev-parse --short HEAD` and note if it has uncommitted changes.

## Run order and release gates

- **P0** is mandatory for its applicable gate. Start with `Demo and pilot` cases on the exact demo device; then run the `Pilot` cases on school-representative devices. **P1** covers important classroom reliability; **P2** covers broader regression or optional functionality. `Extended` cases still apply if the feature is advertised or used during the pilot.
- `If AI is demoed` and `If configured` apply only to the features you actually enable or promise. Use `N/A` only when intentionally out of scope, with a reason in **Actual result**. Use `Blocked` when a required prerequisite is missing; it is not a pass.
- Record OS, browser/version, viewport or device model, online/offline state and model/provider state. Run the core flow on a fresh profile and a returning profile, online and offline after a first load. Use a separate disposable profile for destructive tests. Use the production preview for service worker tests.
- Log failures with the observed result, reproduction steps and a defect ID. Severity is impact, not case priority: **Critical** = safety/privacy exposure, data loss or invalid math with no safe workaround; **Major** = a key feature fails or a learner cannot finish; **Minor** = localized issue with a reasonable workaround; **Cosmetic** = visual issue with no functional impact. Retest on the fix build, then rerun adjacent flows.
- For the demo, require all applicable P0 demo cases to pass. Before a school pilot, require all applicable P0 cases to pass, teacher review of the intended material, a device-specific QA run and school approval. Unresolved safety, privacy, data-loss or material math errors are no-go for affected features. Record any accepted P1/P2 exceptions and who approved them.

## School test setup

Use fictional nicknames and prompts. Do not enter or record student names, photos, voices, contact details or school IDs in public issues or this repository. Start with adult testers. Before involving learners, get school approval and any required consent, agree who can access evidence and how long it is retained, and decide how shared browser profiles will be reset between learners. Review what optional cloud or remote AI and voice services receive before enabling them.

A suggested pilot task: **Grade 4 → Angle Types → Explanation → Example → Practice → Results**. Use **60° → acute angle** and **a square corner → right angle** as examples where offered, and have a teacher review all items shown in the pilot. Keep technical QA results and learning outcomes separate.
