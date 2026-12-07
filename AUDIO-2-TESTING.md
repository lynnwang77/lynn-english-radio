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
- [ ] Listen to the two initial Bible MP3s and decide whether the synthetic eSpeak voice is acceptable or should be replaced before release.

## iPhone Safari — real-device checks still required

Test on the actual iPhone in Safari, first with the built-in speaker and then with headphones:

1. Start Play Category in Life, Work, and Bible.
2. Lock the screen immediately after playback begins.
3. Confirm audio continues through the current MP3.
4. Confirm the next course or sentence begins after the current MP3 ends.
5. Confirm Control Center shows the current course/sentence metadata.
6. Use Control Center and headphone controls to Pause and Resume.
7. Test Previous, Next, and Stop from the page.
8. Start Loop Category and confirm it returns to the first item after the last.
9. Repeat with the built-in speaker and headphones; record any difference.
10. Repeat with a lesson that has no MP3 and confirm the visible missing-audio warning.

## Known limitation

The category player uses one native audio element and updates its source at item boundaries. Media Session and Audio Session support are requested where the browser exposes them, but iOS Safari may still restrict JavaScript-driven transitions after locking. These transitions, Control Center behavior, built-in speaker output, and headphone behavior remain **unverified until tested on a physical iPhone**. No claim is made that browser limitations have been bypassed.

## Safety / release

- This branch must remain separate from \`main\`.
- Do not merge or publish the production site until the user has completed the iPhone checks and explicitly approved release.
- No Firebase rules, sync schema, or user learning records are changed by Audio 2.0.