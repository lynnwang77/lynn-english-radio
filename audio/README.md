# Audio assets

- \`tracks/\` and \`sentences/\` contain the existing legacy MP3 assets and must remain unchanged during Audio 2.0.
- \`imported/\` contains locally hosted MP3 files for newer imported or curated lessons.
- The built-in Bible lesson MP3s are generated offline in GitHub Actions with Piper \`en_US-joe-medium\`; no paid TTS API, API key, or runtime audio service is used. The Piper project lists this voice as CC0 in its current voice licensing table.
- New imported JSON lessons may provide \`trackAudio\` for a complete lesson and/or \`sentences[].audio\` for sentence recordings. Use same-site paths such as \`audio/imported/lesson-name-01.mp3\`.
- The category playlist does not silently replace a missing MP3 with browser speech. Missing recordings are reported and skipped; failed MP3 loads are reported as errors.