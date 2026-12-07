# Audio 2.0 acceptance checklist

## Desktop/browser regression

- [ ] Existing 12 legacy courses, 79 sentences, and 91 MP3 files remain unchanged.
- [ ] Single sentence Play and Loop still work.
- [ ] Single-course Play All and Loop All still work.
- [ ] Playback speed, Study Mode, Radio Mode, favorites, review progress, Today, and Life/Work/Bible navigation remain intact.
- [ ] Play Category uses only current lessons in the selected category, in stable course/sentence order.
- [ ] Archived and Inbox lessons are excluded.
- [ ] Loop Category returns to the first item after the last item.
- [ ] Previous, Next, Pause, Resume, and Stop work.
- [ ] Changing view or category does not clear the active category queue.
- [ ] Missing MP3 files are visibly reported; category playback does not silently use SpeechSynthesis.
- [ ] MP3 load errors are visible and do not silently switch to device speech.
- [x] User listened to the initial Bible MP3s and reported that the eSpeak voice sounds machine-like. Replace it with a more natural voice before release.
- [x] User selected the Normal natural-voice recording. The short sentence MP3 is mapped to sentence playback, and the full reading MP3 is mapped to the lesson-level `trackAudio`.

## iPhone Safari — physical-device checks

User-confirmed tests on the Bible category:

- [x] Start Category Radio and lock the iPhone while audio is playing.
- [x] Audio continues through the current MP3 after the screen is locked.
- [x] The next item automatically begins when the current MP3 ends, while the phone remains locked.

Still pending on the physical iPhone:

- [ ] Repeat lock-screen playback and auto-advance in Life and Work.
- [ ] Confirm Control Center shows the current course/sentence metadata.
- [ ] Use Control Center and headphone controls to Pause and Resume.
- [ ] Test Previous, Next, and Stop from the page.
- [ ] Start Loop Category and confirm it returns to the first item after the last.
- [ ] Compare built-in speaker and headphones; record any difference.
- [ ] Test a lesson with no MP3 and confirm the visible missing-audio warning.

## Known limitation

Lock-screen continuation and automatic next-item playback have been confirmed by the user on a physical iPhone for the Bible category. This does not yet verify Life/Work categories, Control Center or headphone remote controls, loop behavior, missing-audio handling on-device, or speaker-versus-headphone differences. The category player uses one native audio element and updates its source at item boundaries; no claim is made that all iOS Safari limitations have been bypassed.

## Safety / release

- This branch must remain separate from `main`.
- Do not merge or publish the production site until the remaining acceptance checks are complete and the user explicitly approves release.
- No Firebase rules, sync schema, or user learning records are changed by Audio 2.0.
