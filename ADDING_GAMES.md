# Add a game

Start from the playable timing example.

    cp -R starter games/my-game

Change the slug in games/my-game/game.json to my-game. Update the title, controls, description and gameplay. Keep assets relative. Your folder needs index.html and game.json at the root. Include game.js, any required assets, and optionally lobby.js. Each folder must run from an ordinary static server. Use the optional SDK to enable shared scores, session timing and saves.

## Metadata

Copy the shape in starter/game.json. Use an immutable lowercase slug with hyphen separators. It doubles as the game ID and its URL is /play/my-game. Choose one or more categories from Arcade, Racing, Puzzle, Strategy, Action, Sports, Casual and Multiplayer. The first is the main genre. List supported input types from Keyboard, Mouse, Touch and Controller. Use a numeric width divided by height for ratio.

Use draft, soon or published for status. Published entries need a release date in YYYY-MM-DD format, controls and artwork. A coming soon game can omit its date. Featured order starts at 1. Zero removes the banner. Give every file update a new version and write patch notes in notes.

Use score high for points or distance, low for elapsed milliseconds and none to hide rankings. Set rate to a realistic maximum score per second for high scores. Include a space in unit if desired. Set rate to 1 when no scoring applies.

Reserve runtime arcade for games using the shared Canvas shell. The packing script replaces their index.html, lobby.js, runtime.js and cover.webp from the SDK and artwork directories. Other games keep their own entry files. For custom builds copy sdk/lobby.js into the game when updating the bridge.

## Artwork

Provide an 800 × 450 landscape thumbnail and a 2000 × 800 cover. Compose the main subject toward the right for the hero. An optional 900 × 1200 portrait image replaces the card on phones. Use short muted MP4 or WebM previews. In repository mode put images under public/art and set the matching /art/filename.webp paths. Use the dashboard upload controls for cloud artwork.

## Publishing

In guest mode run npm run pack:games and restart npm run dev. Commit the game folder, artwork and regenerated lib/catalog.json together. Push to main to publish through the two linked Vercel projects. Static game files are public on the games host even when omitted from the catalog. Keep unreleased code outside that deployment.

With Supabase connected, adding an uploaded game requires no website build.

1. Go to /admin, select Add game and choose the ZIP. Compress the contents of the folder, not a parent directory. Upload the cover, thumbnail and optional media. Set categories, controls and supported devices.
2. Check the embedded preview. Choose Unpublished to save a private draft, Coming soon to list the artwork, or Published to make it playable. Save changes. Game code stays in private Storage. Public artwork has public URLs.
3. For an update, edit the existing game. Keep its slug, upload the replacement ZIP, increase the version and add notes. Preview before saving. Saving a draft on an existing live game unpublishes it. Keep the edit unsaved until ready to switch.
4. To roll back, load the earlier version, review metadata and visibility, preview and save. This changes the active configuration on the same game row. Preserve compatibility with older save formats.
5. Delete only when you intend to remove the game and related player data. The dashboard requires the slug. Private objects from discarded previews and old uploads can remain in storage. Remove unreferenced objects from Storage after checking game_versions.

For repository publishing with Supabase run npm run publish:game -- my-game. It validates the manifest, packages the files, uploads assets and stores the configured version and status without rebuilding the app. Choose draft for an initial review. Production credentials must be present in the local environment. This command targets the configured Supabase project.

ZIP limits are 50 MB compressed, 150 MB expanded, 50 MB per file and 1,500 entries. Reject encrypted entries, symlinks, duplicate paths, unsupported extensions and unsafe names. Use simple ASCII filenames. The validator reads data into memory with size and checksum checks. It never executes uploaded code.

For a new release, play through a round in both layouts, test sound, retry, pause, touch, fullscreen and keyboard focus. Confirm that existing saves and personal records survive the update.


## Developer testing

1. Keep the starter’s optional SDK calls. Read getDeveloperSettings() before restoring progress. Use a single versioned save for the current launch. Keep normal defaults when the SDK is absent.
2. Follow the Slow motion control in starter/game.js and the control schema in LOBBY_SDK.md. Register game-specific controls only during developer play. Make all content available for a new developer save unless fresh is true. Keep edits in the test save. Never change shared item definitions.
3. Check shop prices, requirements, challenge rewards, unlock restoration and input shortcuts. Test resetting midway through play. Confirm the normal save, records and play history stay unchanged after switching back.
4. Run npm run pack:games. For a Lobby ZIP run node --import tsx scripts/pack.mjs lobby and use dist/lobby. The publishing command builds this version automatically. Reserve developer.js at the game root for optional developer code. Load it only on an authorized launch.
5. Run npm run export:games and npm run export:crazygames for external builds. Both disable Lobby negotiation and exclude developer.js. Test each ZIP, then test with lobby.js unavailable. Never use an external ZIP as the Lobby upload.
