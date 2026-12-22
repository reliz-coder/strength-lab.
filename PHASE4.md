# Delta Lab 20.0 · Phase 4

The draft includes three revised position pairs, updated training and backup screens, and a check for missing offline files. Production stays on 19.0. The two outstanding checks are a physical iPhone upgrade and a qualified trainer’s review.

## Exercise illustrations

These are AI-generated stills. Play alternates the two positions. A trainer should compare the movement, grip, stance and equipment in each pair with the written [setup instructions](exercise-setup-data.js). In particular, the reverse fly’s rear view obscures the cable crossing, and the pulldown angle makes the exact grip hard to see.

### Hip thrust

Revised side view. Check foot placement, bench contact and the finish.

| Start | Finish |
| --- | --- |
| ![Hip thrust start](guide-media/Delta20_Hip_Thrust-0.webp) | ![Hip thrust finish](guide-media/Delta20_Hip_Thrust-1.webp) |

### Bayesian cable curl

Revised side view. Check elbow position in both frames and the low cable path.

| Start | Finish |
| --- | --- |
| ![Bayesian cable curl start](guide-media/Delta20_Bayesian_Cable_Curl-0.webp) | ![Bayesian cable curl finish](guide-media/Delta20_Bayesian_Cable_Curl-1.webp) |

### Cable reverse fly

Revised pulley height. Check the crossed cables and arm path.

| Start | Finish |
| --- | --- |
| ![Cable reverse fly start](guide-media/Delta20_Cable_Reverse_Fly-0.webp) | ![Cable reverse fly finish](guide-media/Delta20_Cable_Reverse_Fly-1.webp) |

### Neutral-grip lat pulldown

Check the handle shape and whether the palms-facing cue is clear.

| Start | Finish |
| --- | --- |
| ![Neutral-grip lat pulldown start](guide-media/Delta20_Neutral_Grip_Lat_Pulldown-0.webp) | ![Neutral-grip lat pulldown finish](guide-media/Delta20_Neutral_Grip_Lat_Pulldown-1.webp) |

### Pallof press

Check the line of pull and stable torso.

| Start | Finish |
| --- | --- |
| ![Pallof press start](guide-media/Delta20_Pallof_Press-0.webp) | ![Pallof press finish](guide-media/Delta20_Pallof_Press-1.webp) |

### Cable fly

Check the elbow angle, shoulder position and cable height.

| Start | Finish |
| --- | --- |
| ![Cable fly start](guide-media/Delta20_Cable_Fly-0.webp) | ![Cable fly finish](guide-media/Delta20_Cable_Fly-1.webp) |

### Cable lateral raise

Check the arm path and stance beside the pulley.

| Start | Finish |
| --- | --- |
| ![Cable lateral raise start](guide-media/Delta20_Cable_Lateral_Raise-0.webp) | ![Cable lateral raise finish](guide-media/Delta20_Cable_Lateral_Raise-1.webp) |

### Dumbbell Romanian deadlift

Check the hip hinge, back position and distance of the weights from the legs.

| Start | Finish |
| --- | --- |
| ![Dumbbell Romanian deadlift start](guide-media/Delta20_Dumbbell_Romanian_Deadlift-0.webp) | ![Dumbbell Romanian deadlift finish](guide-media/Delta20_Dumbbell_Romanian_Deadlift-1.webp) |

### Single-arm cable row

Check the starting reach, elbow path and torso position.

| Start | Finish |
| --- | --- |
| ![Single-arm cable row start](guide-media/Delta20_Single_Arm_Cable_Row-0.webp) | ![Single-arm cable row finish](guide-media/Delta20_Single_Arm_Cable_Row-1.webp) |

## Results from the isolated test

- Verified the version 19.0 source against commit `0f2f15230511247d8782b4842a32908af09f12b2`. In the Chrome preview, that build still displayed 17.1 in Settings. Opened the 20.0 draft on the same preview path. Both logged sets survived, including 14 cable fly reps. The title and Settings showed 20.0.
- Downloaded a JSON backup from the old preview, picked that file in 20.0, checked its preview and restored it. Confirmed the saved equipment profile, active workout and the separate “Before your last restore” copy. This used synthetic training data.
- Verified the current worker reported all 233 expected offline resources. Simulated an interrupted install, a missing image, failed repair and successful repair. The offline indicator covers local screens and guide images. External video links still require a connection.
- Tested 320, 390 and 430 pixel portrait views, an 844 × 390 landscape layout and simulated screen insets. The expanded rest timer occupies a separate row. The set editor and notes open without selecting a text field, and closing notes returns focus to the shortcut.
- All six Node tests and syntax checks passed. The separate comparison with 19.0 produced the same program review, strength trends and targets for 16 synthetic sessions and a duplicate. Keyboard and viewport events in the automated checks are simulations.

## Remaining device check

Use an isolated HTTPS test origin on an iPhone and sample records. Keep the same origin and path for both builds so the installed app can see the previous data.

- [ ] Install the 19.0 test build from Safari. Log sets and a measurement, leave a workout in progress and save a JSON backup in Files.
- [ ] Update that same test location to 20.0. Reopen from the Home Screen. Verify the version, sets, history and measurement. Allow the offline check in Settings to finish.
- [ ] Save a setup note with the keyboard open. Confirm the note field and Save control remain reachable in portrait and landscape. Check the rest timer and form guide during a workout.
- [ ] In airplane mode, relaunch from the Home Screen. Check a guide and both frames, then edit a set and save a note. Reopen and verify the changes.
- [ ] Export the 20.0 backup. In the isolated test install, restore the 19.0 file and check the on-device safety copy. Restore the 20.0 file and verify notes and workout counts. Nutrition exports and progress photos are separate.
- [ ] Record the iOS version, device, results and any remaining defects. Record the trainer’s review separately.
