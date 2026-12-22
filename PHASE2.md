# Delta Lab 20.0 — Phase 2 implementation
Base release: 19.0 (0f2f15230511247d8782b4842a32908af09f12b2).
This is a review candidate, not a production release. Do not merge or publish before Phase 3.

## Implementation
- My setup & notes from Train, the in-workout form sheet and Library. Save multiple equipment profiles per exercise, including machine settings, pulley notches, bench/seat adjustment, attachment and free text. Selecting and saving a profile makes it the active profile.
- Additive `state.exerciseSetupNotes` within the existing `strength-lab-data-v1` object; includes notes in the existing full JSON backup and update checkpoint. Existing session, measurement, progression, active draft and recovery data keys remain unchanged. Older backups without notes can still be restored; restoring replaces current notes.
- 31 programmed movements have distinct equipment, alignment, setup, movement and form checks. Other library alternatives retain movement-family cues and notes. Height suggestions are body-relative starting positions, not universal machine pin numbers.
- Eight exercise-specific AI-generated position pairs (16 local images) replace previously related examples; source images elsewhere are identified as Free Exercise DB / Everkinetic. Illustration pairs are not continuous real video, and should receive trainer/visual review. Remaining related examples for nonprogram exercises are explicitly labeled.
- Position controls and a user-triggered timed two-position loop (with speed and pause) share the same implementation in the library and quick guide. Artwork remains local/offline. Existing external full-motion video links are search links, not verified clips.
- More compact training reference and consistent setup/notes cards, with dark/light/system theme variables. Preserve logging and analytics core.
- Header and Settings show 20.0. New service-worker cache namespace and cache-busted changed assets.

## Validation
Run `node tests/phase2-check.cjs` in the repository root. The test uses a minimal DOM and simulated storage, not a device/browser. It verifies all current program movements have setup data and a pair of bundled references, eight replacement pairs, every precache path exists; notes creation, reopen, multiple profiles, deletion and failed-save rollback; unchanged fixture history, measurements, progression and draft.
All JavaScript files passed `node --check`.
A real-browser smoke test could not run in the implementation environment because the Chromium binary was missing. Do not claim iPhone layout, PWA offline behavior, timer behavior, backup/restore or production cache migration are verified until independent Phase 3 checks. The user's existing device was not accessed or modified.

## Phase 3 checklist
- Open locally in a real mobile-size browser (390px and narrow 320px) and Safari/iOS PWA; inspect light/dark modes and accessible control focus/labels.
- Exercise notes through Train and Library; save two gym profiles, select previous and save, edit/delete; verify persistence after reload and export/restore of full backup, including legacy backup behavior.
- On all 31 program movements verify guidance is appropriate and each displayed asset decodes and depicts intended variation. Have a qualified coach review AI illustrations and written setup. Confirm related alternative images are labeled.
- Complete and edit sets, open/close guide on current set, check rest timer and draft recovery; compare progression/trends with identical fixture from release 19.0.
- Verify service worker update from 19.0 (including installed Home Screen PWA), offline reload and notes save, backup checkpoint, no changes to history and accurate 20.0 label. Verify existing nutrition screens and records.
