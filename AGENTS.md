<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Lobby development

Use plain language. Keep the UI focused on playing games. Do not add advertising, payments, artificial progression or social features. Use the dark neutral palette, lime actions, Geist typography, rounded artwork and restrained Motion transitions. Keep navigation keyboard accessible and respect reduced motion.

The Next.js app uses server-rendered catalog data and client components for interactions. Read app/Shell.tsx, app/Player.tsx and lib/model.ts before changing cross-page behavior. Keep the root app and games host separate. Use lib/server.ts only on the server. Check identity and admin authorization in every privileged endpoint. Keep RLS and explicit database grants. Never place a service secret or owner email in browser code.

Use npm with package-lock.json and TypeScript strict mode. Follow .prettierrc. Keep game code dependency-free and portable. Start new games from starter, then follow ADDING_GAMES.md and LOBBY_SDK.md. Do not hand-edit shared runtime copies inside games. Run npm run pack:games to regenerate them. Keep slugs immutable. Increment versions for file updates. Never invent users, scores or play counts.

Run npm run lint, npm test and npm run build. Start the guest server and run npm run test:browser. Inspect test-results at phone, tablet and desktop widths. Verify standalone exports and fallback play without the SDK. Run actual Supabase integration tests on an isolated project before shipping database or auth changes.
