# Drift / Dodge

A lightweight, portrait-first endless arcade game built for the browser and YouTube Playables. Move through the gaps, avoid the gates, and beat your best run.

The challenge rises with your score: gates fall faster and arrive more often, gaps narrow and shift farther, and the background glow intensifies. The ball gradually shrinks as the pace climbs. Gates remain stationary through the medium game; from score 1,000 some slide sideways, and from score 1,200 they gradually grow taller. At higher scores, visible colored pieces on the inside edges of gates extend and retract like a short tunnel. Their maximum reach is included in the clearance calculation, so the opening remains wide enough for the ball even at full expansion.

Collect coins that appear at random intervals of 2–5 gates; each is randomly worth 1–10 coins, shown on the pickup. Their little meteor, crystal, ring, or star designs match your equipped planet. From score 1,000, occasional 🚀 pickups appear off-center in a wider gate gap, rewarding a small sidestep; they are spaced about 35–50 gates apart. Each pickup starts 4.5 seconds of automatic vertical bullet fire; shots open approaching gates by sliding their bars outward. The burst ends on its own. The current run's coin total appears in the upper-right HUD, beside your banked balance. If you have at least 20 unbanked run coins when you hit a gate, you can spend a quarter of them (rounded up) to continue from that exact moment; the keep-going prompt shows gained coins and revive fee on separate lines. With fewer than 20 run coins, the run ends normally. Choosing **End Run** banks the remaining coins. Every time the run total reaches another 100 coins' worth, a 12-second **Gold Rush** begins: the ball randomly shrinks or grows and the gaps randomly widen or narrow. Use the **MUSIC ON/OFF** toggle in the upper-right to mute only the background track; gameplay sound effects remain enabled.

The **Style Shop** has original cartoon ball designs such as Candy Swirl, Fireball, Prism Pop, and Happy Face. Planet backdrops progress from Earth to Mars (best score 250), Jupiter (600), Saturn (1,200), and the Sun (2,000); new planets are celebrated and saved automatically. Twinkling stars and occasional meteors bring each scene to life. Ball designs and gate colors cost 500–1,500 coins; planet scenes are score rewards, not coin purchases. Bought and equipped styles remain available in later games: browser preview saves them locally, and YouTube Playables uses its save API. Coins are in-game currency only; there are no real-money purchases.

## Engine choice

This project uses **Phaser 4**, TypeScript, and Vite. Phaser is built for browser games, provides WebGL/Canvas rendering and built-in game-loop and input features, and keeps this 2D game independent of native app runtimes. Raw Canvas would be smaller but needs more custom gameplay infrastructure; Unity or Godot would add export and runtime complexity that this compact web game does not need.

## Play locally

Requires Node.js 22 or newer and npm.

```powershell
npm ci
npm run dev
```

Open the local URL printed by Vite. The preview runs without a YouTube account; game progress is stored locally in the browser.

## Controls

- Touch: touch and drag to steer.
- Mouse: click and drag to steer. Mouse and touch both move the ball relative to where the drag began, so pressing away from the ball will not make it jump.
- Keyboard: hold the left/right arrows or A/D.
- Start or retry: use the **Start Run** / **Try Again** button, or press Enter.

### Test on a phone

Run `npm run dev` on your computer, connect the phone to the same Wi-Fi, and open the **Network** URL printed by Vite (for example, `http://192.168.1.74:5173/`). Touch and drag across the game to steer. If the phone cannot connect, check that your computer's firewall allows Node.js on the private network.

## Build and preview

```powershell
npm run typecheck
npm run build
npm run preview
```

Vite writes the static game to `dist/`. Relative asset paths allow the same build to run from a GitHub Pages project subpath or in the Playables ZIP.

## GitHub Pages

Push this project to a GitHub repository with a `main` branch. In repository **Settings → Pages**, set the source to **GitHub Actions**. The workflow at `.github/workflows/pages.yml` builds and deploys `dist/` after each push to `main`. GitHub Pages is a public browser preview; it does not submit or publish the game to YouTube Playables.

Vite gives built JavaScript and CSS files content-hashed names, so a normal page reload after a successful deployment fetches the new files without asking visitors to clear their browser cache. An already-open tab needs a normal reload, and GitHub's deployment/CDN may take a short time to update after a push.

## YouTube Playables

The official SDK is loaded in `index.html` before the game module. In the Playables environment, the game reports `firstFrameReady()` before `gameReady()`, handles platform pause/resume and audio preference events, loads/saves the best score, coin balance and cosmetics, and submits each run's score. Outside YouTube, it uses local storage and remains playable.

The **Ranking Info** screen explains the global leaderboard behavior. This project submits run scores with `ytgame.engagement.sendScore()`, which lets YouTube show score rankings in its Playables UI. The SDK does not expose an API to download all players or their scores for an in-game list. The local browser preview therefore cannot show a global leaderboard; building a separate one would require a backend and a player identity/privacy design.

### Publishing access and steps

YouTube Playables developer access is currently an invitation-based private preview. This is a web-game submission, not an Android APK or Google Play Console release. Start with Google's [Playables interest form](https://docs.google.com/forms/d/e/1FAIpQLSdvdQ0lgIq2369aemj1O6w8R8FwGn9O5ARRGODDDUbVINCRJQ/viewform) and wait for access/onboarding. The publishing account needs channel-manager permission on the YouTube channel that has been onboarded to Playables.

After you receive access, the [Developer Portal](https://www.youtube.com/playables_portal) guides you through uploading the ZIP, entering game metadata and thumbnail images, testing desktop/mobile web and YouTube on Android/iOS with the official [Playables Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite), obtaining an IARC age rating, and submitting the release for review. The game becomes publishable only after approval. See Google's [Developer Portal guide](https://developers.google.com/youtube/gaming/playables/developer_portal) for current requirements and steps.

Before submission:

1. Follow the [YouTube Playables developer portal](https://developers.google.com/youtube/gaming/playables/developer_portal) onboarding and release steps.
2. Run the official [Playables SDK Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite) against the uploaded/preview build and resolve any reported issues.
3. Use the portal's YouTube preview and device checklist, including Android and iOS devices.

The official test suite and YouTube preview require an onboarded developer account. They cannot be run from this repository's local browser preview.

## Create the submission ZIP (Windows PowerShell)

First run `npm ci` and `npm run build`, then package the **contents** of `dist` (not the `dist` directory itself):

```powershell
New-Item -ItemType Directory -Force release | Out-Null
Compress-Archive -Path dist\* -DestinationPath release\drift-dodge-playables.zip -Force
```

Upload the ZIP through the Playables developer portal. Recreate it after every production build. Do not upload source maps or development dependencies.

## Project layout

- `src/game.ts` — game scene, controls, scoring, difficulty, and shop UI.
- `src/art.ts` — original vector-style ball, planet, and collectible illustrations.
- `src/cosmetics.ts` — cosmetic catalog, default looks, score unlocks, and prices.
- `src/playables.ts` — official SDK integration, progress validation, and local-save fallback.
- `src/audio.ts` — generated looping chiptune, sound effects, and platform audio preference.
- `src/style.css` — responsive mobile/desktop shell.
- `.github/workflows/pages.yml` — automated GitHub Pages build and deployment.

## License

No license has been selected yet. Add one before accepting outside contributions or granting reuse rights.
