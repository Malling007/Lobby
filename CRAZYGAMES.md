# CrazyGames export

Reviewed the official [technical requirements](https://docs.crazygames.com/requirements/technical/) and [SDK introduction](https://docs.crazygames.com/sdk/intro/) on 14 December 2026. Recheck both before submitting.

## Build a separate package

    npm run export:games
    npm run export:crazygames

Standalone builds go to dist/standalone. The CrazyGames builds go to dist/crazygames. The second command injects the official HTML5 v3 script immediately before lobby.js in the exported index.html. It leaves the original game unchanged. Keep a plain script tag with src="lobby.js" so the exporter can find it.

The shared adapter uses the CrazyGames SDK when present without a Lobby parent. It initializes the official SDK, maps active play and pauses to the [Game module](https://docs.crazygames.com/sdk/game/) and routes saves through the [Data module](https://docs.crazygames.com/sdk/data/). Keep platform logins, leaderboards and navigation outside the games. No Lobby account or SDK server connection is required. Never ship environment files, private assets or keys.

## Submission checklist

1. Unzip a copy and serve it over HTTP. Check relative paths, the first playable frame, mobile orientation, keyboard focus, touch input and sound activation. Test with the official developer preview before uploading a release.
2. Check the current limits. At review time the total was 250 MB and 1,500 files. Initial download was capped at 50 MB, or 20 MB for mobile homepage eligibility. Lobby uses a tighter 50 MB ZIP limit for portability.
3. Basic Launch allows an optional SDK. When integrated, send gameplay start when the player starts playing. Keep ads disabled. For full integration, send start and stop around actual gameplay. Check the save and account requirements for each game.
4. Test restart, save recovery, muted audio, pause, and resume after switching tabs. Confirm no requests reach Lobby. Review current artwork and listing requirements separately in the developer portal.
5. Submit the chosen ZIP through your developer account. Generating an export does not submit a game or imply platform approval.

