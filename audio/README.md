# Audio assets

- `tracks/` and `sentences/` contain the existing legacy MP3 assets and must remain unchanged during Audio 2.0.
- `imported/` contains locally hosted MP3 files for newer imported or curated lessons.
- The two built-in Bible lesson MP3s are initial offline test recordings made with the open-source eSpeak US English voice (`en-us+f3`) and FFmpeg. No paid TTS API, API key, or runtime audio service is used.
- This first-pass voice is synthetic and less natural than the original AI Normal recordings. Listen to it during acceptance testing; it can be replaced with a preferred recorded voice before release.
- New imported JSON lessons may provide `trackAudio` for a complete lesson and/or `sentences[].audio` for sentence recordings. Use same-site paths such as `audio/imported/lesson-name-01.mp3`.
- The category playlist does not silently replace a missing MP3 with browser speech. Missing recordings are reported and skipped; failed MP3 loads are reported as errors.
