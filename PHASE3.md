# Delta Lab 20.0 · Phase 3 review

The changes are on the draft branch. Version 19.0 remains the production baseline. The prior implementation notes in PHASE2.md describe an earlier build.

## Training experience

- The overview shows the active day in the five-day rotation, workout totals, a start or resume action and photo rows. The set editor groups the target, set count, weight, reps and effort with direct links to setup notes and the form guide.
- My program lists the 32 distinct programmed movements, including the preacher curl added when Day 3 is built. Each has equipment, setup, alignment cues and two positions. Nine pairs are labeled AI illustrations. The rest use the existing photo collection. Play alternates stills. Full video search needs a connection.
- The exercise library preserves search and filter context after viewing a guide. Non-exact examples carry a label. The palette, spacing, control sizes and photo treatment extend to related screens. Meal photos use a smaller footprint.
- Profiles select stored machine settings for the current exercise. They share its history and targets. Training backups include notes and recoverable drafts. Nutrition exports remain separate and body photos stay local.

## Checks completed

Chrome previews used synthetic data at 320, 390 and 430 CSS pixels. Checked dark and light training screens, note save and reload, guide controls, library search and return, tab navigation, set logging and editing, a running rest timer, and the standalone JSON download. Reproduced a stale-window draft overwrite and confirmed all three windows reopened with the corrected 9 reps, the equipment note and set 2 selected after the fix.

Run from the project root with Node 20 or newer.

```sh
for file in *.js tests/*.cjs; do node --check "$file" || exit 1; done
for file in tests/*.cjs; do node "$file" || exit 1; done
```

- The catalog test checks movement coverage, matching media paths and setup notes. The storage tests exercise profile selection, draft-only backups, failed writes, malformed restores, older backups, cancellation, restore rollback, stale drafts and recovery.
- The offline simulation tests an interrupted install, old cache retention, activation, offline launch, 232 local resources, network failure and a failed update checkpoint.
- The progression test uses 16 dated sessions plus a duplicate, comparing full and filtered trends, program review and coaching targets. The comparison also passed against version 19.0 at commit `0f2f15230511247d8782b4842a32908af09f12b2`. To repeat it, pass a directory containing that version’s app.js, review.js and delta-strength-v12.js to `node tests/phase3-progression.cjs`.

## Before release

Test the installed iPhone Home Screen upgrade and offline relaunch using backed-up test data. Check the iOS keyboard, safe areas, backup file and restore. Browser previews and the simulated worker do not verify iOS cache migration. Have a qualified trainer review the generated positions and cues before release. No production data was used in testing.
