# Lobby

[Play Lobby](https://lobby-malling007.vercel.app) or open the [standalone games host](https://lobby-games-malling007.vercel.app/skate/index.html).

Lobby is a personal arcade built with Next.js App Router, TypeScript, Tailwind, Geist, Motion and Lucide. Games run in sandboxed frames on a separate origin. The public release uses guest mode. No advertising, payments or third-party analytics.

## Run locally

Use Node 24 LTS or later with npm. From this directory run

    npm ci
    npm run dev

Open http://localhost:3000. The game server uses http://127.0.0.1:3001. Choose another pair with PORT=4000 npm run dev. Use localhost for the app so its cookies stay separate. The game server binds to loopback. Use the public deployment to play on another device.

Guest mode loads the repository catalog and saves favorites, scores, game saves, active time and history in IndexedDB. Clearing site data removes those records. There are no fake users or shared statistics. Guest mode hides login and rankings, redirects /admin and disables the cloud API. Settings lets you disable autoplay.

## Enable the backend

The public site uses the dedicated Lobby Supabase project in Stockholm. Share [Create account](https://lobby-malling007.vercel.app/signup) with friends. Choose a username, avatar and password. Sign in with your current username after a rename. These accounts have no recovery email. Sign out from the profile menu or Settings. Guest data stays on this device unless you accept Transfer.

For username accounts, apply all SQL migrations in order. Set NEXT_PUBLIC_USERNAME_LOGIN=true, the public Supabase URL and publishable key, SUPABASE_ANON_JWT (the project anon JWT), and LOBBY_EDGE_KEY (generate a unique value with openssl rand -hex 32). Keep the latter on the Next.js server. Run node --env-file=.env.local scripts/bundle-edge.mjs to produce the single index.ts for the lobby Edge Function. Deploy it with JWT verification enabled. The bundle contains only the digest of the server key. Rebuild and deploy this function after changes to the player API, shared validation or the server key. Supabase supplies the database credentials inside the function. Registration uses a random non-deliverable alias in Supabase Auth. It cannot grant an administrator role.

Direct database mode and admin publishing require additional configuration.

1. For a fresh hosted project run the SQL files in [migrations](supabase/migrations) once in filename order in its SQL editor. This creates the tables, roles for the app, policies, views, functions and four storage buckets. Only the server can write to the tables.
2. Merge the variables from .env.example into the ignored .env.local. Preserve any existing Vercel variables and the local owner email. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY together. Set SUPABASE_SECRET_KEY to the server secret. Generate BUNDLE_SIGNING_SECRET with openssl rand -hex 32. Keep secrets out of public variables.
3. Run npm run pack:games and npm run seed. The seed only inserts missing repository games. It never writes player data. Run npm run dev again.
4. Set the Supabase site URL to your Lobby URL. Allow /auth/callback at that origin and http://localhost:3000/auth/callback for development. Configure [email delivery](https://supabase.com/docs/guides/auth/auth-smtp) and require verified addresses before setting NEXT_PUBLIC_EMAIL_LOGIN=true. Configure [Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google) with the callback URL shown by Supabase. Then set NEXT_PUBLIC_GOOGLE_LOGIN=true. These flags control the login options.
5. Sign in with the organization owner's email, verify it, and choose a username and avatar. Set LOBBY_OWNER_EMAIL in your local file to this address. Run npm run grant-admin once. It looks up the confirmed account and grants its immutable user ID access. Reload /admin. To revoke access, remove that ID from admin_roles.
6. Rebuild and deploy with the environment variables below. Verify a second account cannot open /admin. Test publishing, save recovery and rankings before inviting players.

## Developer Mode

Apply the developer_mode migration before updating the player API and rebuilding the lobby Edge Function. Deploy both the Next.js app and games host. The migration matches the confirmed personal account by a SHA-256 digest of its canonical Auth UUID. A project without that profile grants nobody access. Only the database owner can provision the single developer_access row. The service can only toggle enabled. Delete that row to revoke access and remove its associated test saves.

Open Settings and enable Developer Mode. Use the lime code button in the game toolbar. The setting starts off and persists across launches. The test save is separate for each game. To resume your normal save, turn off Developer Mode.

For an isolated test project only, create a disposable profile and insert its UUID into developer_access as the database owner. Set TEST_USERNAME and TEST_PASSWORD to that test account. Run BASE_URL=http://localhost:3410 ISOLATED_SUPABASE=1 node tests/developer.mjs against the local username-login app. This test replaces the disposable account’s saves. Run node tests/exports.mjs after generating both ZIPs to test standalone and simulated CrazyGames playback.

## Deployment

Both Vercel projects follow the main branch of the private [Malling007/Lobby repository](https://github.com/Malling007/Lobby). Push to main to publish. Check both deployments when changing a game and its catalog entry.

- [lobby-malling007](https://vercel.com/malling007/lobby-malling007) builds the Next.js app from the repository root.
- [lobby-games-malling007](https://vercel.com/malling007/lobby-games-malling007) serves the games directory on a separate origin. Keep private files and unreleased games outside that directory.

The root project takes the values from .env.example except LOBBY_OWNER_EMAIL and SUPABASE_URL. NEXT_PUBLIC_GAME_ORIGIN must be the game host origin with no trailing slash. The default production origin is https://lobby-games-malling007.vercel.app. Set it explicitly if you fork. The games project needs SUPABASE_URL, SUPABASE_SECRET_KEY and the same BUNDLE_SIGNING_SECRET for uploaded games. Never place secrets in the game folders. SKATE works without those variables.

After editing game files or metadata, regenerate the catalog and run the checks below. Commit the updated files, including lib/catalog.json, then push the commit.

    npm run pack:games
    git status --short

After changing public variables redeploy the app. A local production build uses the public game host unless you override NEXT_PUBLIC_GAME_ORIGIN before building.

## Checks

    npm run lint
    npm test
    npm run build
    npx playwright install chromium
    npm run test:browser

Run the browser checks with the guest app running. Set BASE_URL for a deployed site, TEST_GAME_ORIGIN for another standalone host and CHROMIUM for a local Chromium executable. Tests take screenshots under test-results. Browser tests use an isolated guest context. Only run gameplay tests against a guest release or development database to avoid counting test plays.

The database tests use temporary PostgreSQL through PGlite with local substitutes for Supabase auth and storage schemas. They cover permissions, score checks, username rules, version changes and rollback. Run BASE_URL=http://localhost:3000 ISOLATED_SUPABASE=1 node tests/accounts.mjs only with a fresh, isolated Supabase project. This creates two test users and lists their IDs in test-results/account-ids.jsonl for cleanup. Remove the test users before launch. Email delivery and signed storage uploads require separate integration tests.

## More

[Add games](ADDING_GAMES.md) · [SDK](LOBBY_SDK.md) · [CrazyGames](CRAZYGAMES.md) · [Artwork prompts](ARTWORK.md) · [Development conventions](AGENTS.md)
