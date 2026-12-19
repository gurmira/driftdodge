# YouTube Playables release checklist

## Integration in this project

- The official `https://www.youtube.com/game_api/v1` SDK script is included before the game module in `index.html`.
- `src/playables.ts` checks that the SDK is present and `IN_PLAYABLES_ENV` is true before calling Playables APIs.
- The game calls `firstFrameReady()` before `gameReady()` after the initial screen has rendered.
- Platform pause/resume and audio-enabled changes are wired to the game.
- Best score, coin balance, cosmetic ownership, and equipped cosmetics are serialized with `saveData()` and loaded with `loadData()`; local browser preview uses `localStorage`.
- Coins appear at random intervals of 2–5 gates; each is randomly worth 1–10 and displays its value. Collected value is banked at the end of the run. Every 100 coins' worth collected in a run starts another randomized, 12-second Gold Rush.
- Planet scenes progress Earth → Mars → Jupiter → Saturn → Sun at best scores 0, 250, 600, 1,200, and 2,000. Planet-specific coin art, twinkling stars, and occasional meteors add visual variety without changing the existing coin values or spawn rules.
- The shop contains original Phaser-drawn cartoon ball styles; mouse and touch input moves relative to drag start, and the playfield stays portrait-oriented across screen sizes.
- From score 400 onward, some gates move sideways at randomized speeds and directions while staying inside the playfield.
- The upper-right music toggle mutes only background music; sound effects still follow the Playables audio-enabled preference.
- Run scores are sent through `engagement.sendScore()`.
- Background music and effects are generated with Web Audio and follow the Playables audio-enabled preference.

## Leaderboard limitation

The game submits run scores to YouTube with `engagement.sendScore()`. YouTube can show score rankings in its Playables UI, but the SDK does not provide an API for a game to retrieve every player's name or score. The local browser preview has no global player list. An independent in-game leaderboard would need a separate backend plus a player identity, privacy, and anti-cheat design.

## Before submission

1. Apply through the [YouTube Playables interest form](https://docs.google.com/forms/d/e/1FAIpQLSdvdQ0lgIq2369aemj1O6w8R8FwGn9O5ARRGODDDUbVINCRJQ/viewform) and wait for private-preview access. Access requires channel-manager permission on an onboarded YouTube channel; this is not Google Play APK publishing.
2. After portal access, build with `npm ci` and `npm run build`, then create a ZIP from the contents of `dist/`; `README.md` contains the Windows PowerShell command.
3. Upload the bundle and complete the required metadata and thumbnail entries in the [Developer Portal](https://www.youtube.com/playables_portal).
4. Run the official [SDK Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite) and resolve issues.
5. Test the portal preview on desktop web, mobile web, YouTube for Android, and YouTube for iOS.
6. Obtain the required IARC age rating and submit the release for review. Publish after approval.

The Playables private preview is invitation-based. The SDK Test Suite and YouTube preview require an onboarded account and a portal build; a local Vite preview or GitHub Pages build is not a substitute for those platform checks. See the [official portal guide](https://developers.google.com/youtube/gaming/playables/developer_portal) for current requirements.
