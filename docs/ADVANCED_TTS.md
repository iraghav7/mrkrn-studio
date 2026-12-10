# Article Listening — Browser Text-to-Speech

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md). Current source behavior is described below; device/browser verification is still pending.

**Implementation status:** A browser-native `SpeechSynthesis` reader is implemented in `src/pages/posts/[slug].astro`. Generated narration/audio storage is not implemented.

## 1. Current implementation

The article page provides a Listen panel with:
- Play, Pause, Resume, Stop and Restart.
- Previous/Next paragraph navigation.
- Speed presets 0.75×, 1×, 1.25×, 1.5×, 1.75× and 2×.
- Voice selector populated from voices exposed by the current browser/device.
- Auto-scroll preference.
- Paragraph-level progress and current paragraph indication.
- Current speech text highlighting where the browser speech events permit it.
- Clear listening history and preferences.

The reader uses `SpeechSynthesis` and `SpeechSynthesisUtterance`. It does not generate, upload or store an audio file. Voice availability, language quality, pause/resume behavior and boundary events vary by browser, operating system and installed language packs.

## 2. Local state

Listening position and preferences are stored in browser `localStorage` under article/player-specific keys. This is device/browser-local, not account-synced. The clear action removes listening position and preferences. If storage is unavailable or malformed, the page should continue to work with in-memory defaults.

## 3. Important platform limits

- Do not promise identical voices across devices.
- A remote system voice may use a network service outside MRKRN's control.
- Browser speech can be interrupted by calls, other media, tab lifecycle or OS behavior.
- Paragraph progress is not a true audio-time timeline.
- The browser may not emit reliable word boundary events for every voice.
- No autoplay should occur.

## 4. Not implemented

- Server-generated narration or downloadable MP3 files.
- Audio asset storage/CDN and revision-based regeneration.
- Account-based listening history or cross-device resume.
- Guaranteed word-level progress or audio-duration estimates.

These require a separate provider, rights, privacy, cost, storage and operational decision.

## 5. Verification checklist

- [ ] Test Chrome and Edge on Windows desktop.
- [ ] Test Android Chrome with multiple installed voices/languages.
- [ ] Test Safari/iOS separately if supported.
- [ ] Test empty/late voice lists and `voiceschanged` updates.
- [ ] Test long articles and many paragraph transitions.
- [ ] Test pause/resume/stop/restart and rapid repeated actions.
- [ ] Test voice and speed changes during playback.
- [ ] Test browser interruption, tab hide/pagehide and navigation away.
- [ ] Test unavailable/malformed localStorage.
- [ ] Verify keyboard labels, focus order, status announcements and reduced-motion behavior.
- [ ] Confirm no speech starts automatically.
