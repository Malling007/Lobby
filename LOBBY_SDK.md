# Lobby SDK v1

Copy sdk/lobby.js beside the game. Load it as a classic script before your game code. Use optional chaining so the game works if the bridge is absent. Games never need an account token, a platform URL or Supabase keys.

    const platform = window.Lobby
    const mode = await platform?.init()
    const progress = await platform?.loadProgress()
    const user = await platform?.getUser()

    function startRound() {
      platform?.startGame()
    }

    async function finishRound(score, progress) {
      const result = platform?.submitScore(score)
      platform?.endGame()
      await platform?.saveProgress(progress)
      return await result
    }

Call startRound on actual play, including retries. Call finishRound once on completion. Never block rendering on a network request. Handle a missing value in the same way as an empty save.

## Contract

All methods return promises. Calls initialize the adapter on demand. Check the returned mode before using platform-specific values.

- init() resolves to lobby, standalone or crazygames. Calling it repeatedly reuses the initial negotiation.
- startGame() starts one session. Duplicate starts during a round have no effect.
- setPlayingState(false) pauses tracking. Pass true on resume. Send these events for pause menus and inactive gameplay.
- submitScore(n) accepts a nonnegative safe integer before endGame(). Use milliseconds for low scores. The host replies true for an accepted request or false for an invalid request. A missing response resolves to null. Only authenticated Lobby sessions can rank. Guest bests stay private. Standalone and CrazyGames adapters have no Lobby ranking service.
- endGame() stops the session. A new attempt needs a new startGame().
- saveProgress(value) replaces one JSON save for this game and user. Keep saves under 65,536 JSON characters and 128 KiB encoded. Include a save format version. The host response acknowledges dispatch. Storage errors can arrive later. Keep important transient state in your game.
- loadProgress() returns the saved value or null. Save migrations belong in game code.
- getUser() returns username and avatar in Lobby or null for a guest. The CrazyGames adapter may return its own user object. Avoid requiring identity to play.

## Isolation

The player passes a parent origin and a fresh random token in the URL fragment. The bridge checks the referrer and parent. Messages contain v, id, token, method and data. Responses match v, id and token and carry value. Both sides check the source window and exact origin. The parent chooses the game and user. The SDK cannot supply an account ID or select a different save.

The server checks session ownership, active time, expiry, submission count and the configured scoring limits. Plausibility checks cannot prove fair play. Remove suspicious results from the dashboard. For competitive games, add a deterministic replay or server-authoritative score verifier before trusting a record.

Standalone mode uses localStorage by path. With no SDK file the game remains playable and should keep its own fallback if persistence matters. The starter shows a minimal integration. sdk/runtime.js handles sound, input, Canvas sizing, restart and pause for the archived launch games. SKATE uses its own engine. Its platform.js adapter keeps local saves for standalone play and routes embedded saves to the SDK. Only completed Endless runs submit a score.

