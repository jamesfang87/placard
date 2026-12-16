# Placard

**The museum, collected.** Placard is an open-source, mobile-first trading card game for art museums. Photograph works in the room to mint **Field Capture** cards from your own photo, open daily **Archive** packs of public-domain art, complete themed collections, arrange a Gallery Wall, and trade with friends.

> Placard is an independent project and is not affiliated with, endorsed by, or sponsored by The Metropolitan Museum of Art, the Art Institute of Chicago, or any other museum.

## Status

**Phases 1–4 are implemented.**

- `npm run dev` boots the real app flow: Supabase anonymous sign-in → username onboarding → short spotlight tour → free Daily Archive pack → live profile, collection, catalog, Pack Shop, friends, trades, and wishlist.
- First-time collectors land on Home, are guided to open their first Daily Archive pack, inspect a card in 3D, and visit Binder, Capture, Social, and Profile. The tour is stored per collector.
- Without Supabase env vars, `npm run dev` opens the same new-collector flow in local guest mode with local daily packs, focused shop packs, wishlist, wall, and recycle stored in this browser. With env vars and migrations applied, Supabase takes over automatically.
- API-backed actions are wired end to end: account linking/sign-in, Field Capture crop/compress/identify + Local Discovery, daily and focused shop packs, duplicate recycling, Gallery Wall pinning, adding friends by username/code/QR, Trade Builder, accepting/declining/withdrawing trades, Report/Block, and client-side PNG export.
- Cards open in a draggable 3D record view with face-aware holographic/gilded lighting; Binder sorts owned-first; the Camera opens with a per-collector courtesy warning.

## Included

- Next.js 16 App Router, TypeScript, Tailwind CSS v4, `framer-motion`, `lucide-react`, `zod`, `server-only`
- Minimal Editorial Gallery design: hairline panels, neutral light/Evening Vault dark themes, no top header, bottom tab bar with Capture in the center
- `TradingCard` in five server-rolled finishes (Standard, Textured Canvas, Gilded Gold, Holographic Foil, and Mythic Celestial Filigree), plus an inspectable 3D card record with drag/tap/keyboard rotation, dynamic glare, foil shimmer, and readable card backs
- Live Home, Binder/Collections, Capture, Social, Profile, and separate `/shop` Pack Shop screens; per-collector first-open camera courtesy warning
- **Accounts:** anonymous guest pass → link a password for your username (Supabase Auth) → sign in with username + password on any device, no email required; optional sign-in from onboarding
- **Database:** 9 Supabase migrations, strict RLS + column grants, `pg_trgm` matching, atomic trading/economy RPCs, atomic focused-pack purchase RPC, anonymous onboarding, Storage bucket policy, and a 97-work global Met CC0 seed
- **Capture + economy:** Canvas crop/resize/compression with EXIF stripping, in-memory haversine verification, Gemini 2.5 Flash structured identification, capture rate limiting, edition numbering, free daily packs, 5 category-themed focused packs for 8 Museum Tickets each (collection-only pools, 3× wishlist weighting), duplicate recycling
- **Social + sharing:** friend requests, QR generation/scanning, Trade Builder, atomic accept/decline, reports, blocks, and single-face PNG export

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Useful checks:

```bash
npm run typecheck
npm run lint
npm run build
npm run seed:dry
```

## Configuration

Copy `.env.example` to `.env.local`:

| Variable | Purpose | Client-safe |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact / takedown email in Settings | Yes |
| `NEXT_PUBLIC_REPO_URL` | Repository URL for the GitHub Issues link | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (RLS applies) | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for economy writes, trade RPCs, and seeding | **No** |
| `GEMINI_API_KEY` | Server-only Gemini key for Field Capture identification | **No** |

Never prefix secrets with `NEXT_PUBLIC_`. Server-only values are read in `src/server/` and `src/lib/supabase/admin.ts` only.

## Supabase + BYOK setup

1. Create a Supabase project and fill in `.env.local` from **Project Settings → API**.
2. Apply migrations (or paste them into the SQL editor in filename order):

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

   Migrations create: `profiles` (with onboarding), `artworks`, `user_cards`, `collections`, `collection_artworks`, `wishlists`, `friendships`, `trades`, `trade_items`, `reports`, `capture_attempts`; profile bootstrap and guards; RLS and minimal grants; `set_username`, `match_artworks`, `execute_trade`, `mint_user_card`, `claim_daily_pack`, `consume_capture_attempt`, `recycle_user_card`, `create_trade`, `block_user`, `send_friend_request`, `purchase_focus_pack`; and the `capture-photos` Storage bucket/policies.

3. Seed public-domain art (validated by dry run at 97 CC0 works):

   ```bash
   npm run seed:dry   # fetch + validate without touching Supabase
   npm run seed       # upsert artworks, collections, and collection links
   ```

4. Enable **Anonymous Sign-Ins** in Supabase Auth providers (Authentication → Sign In / Providers).
5. Add `GEMINI_API_KEY` to `.env.local`, restart `npm run dev`, and the app will issue a real guest pass and ask for a collector handle.

## API routes

All routes authenticate first, validate with Zod, delegate to one `src/server/*.service.ts` function, and return `{ error, code }` on failure.

| Route | Purpose |
| --- | --- |
| `POST /api/capture/identify` | Multipart JPEG/WebP + optional `lat`/`lng`; Vision safety + identification, `pg_trgm` match, in-memory GPS check, Storage upload, mint. `mode=local_discovery` mints a manual Local Discovery. |
| `POST /api/packs/open` | Free daily Archive pack of 3 random CC0 works with cooldown claim. |
| `POST /api/packs/buy` | Buy a focused collection pack for 8 Museum Tickets; collection-only pool with 3× wishlist weighting, atomic ticket spend + mint. |
| `POST /api/cards/:id/recycle` | Recycle a duplicate copy into Museum Tickets. |
| `POST /api/account/link` | Authenticated anonymous guest sets a password for their username; preserves the same user id and collection. |
| `POST /api/friends` | Friend request by username or friend code (auto-accepts reverse pending). |
| `POST /api/trades` | Create a pending 1-for-1 to 3-for-3 trade. |
| `POST /api/trades/:id/accept` | Atomic `execute_trade` acceptance by the receiver. |
| `POST /api/trades/:id/decline` | Receiver declines / sender withdraws. |
| `POST /api/reports` | Report a card or profile with a reason. |
| `POST /api/blocks` | Block a collector, cancelling pending trades between both users. |

`GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` stay server-side. Raw GPS coordinates are compared in memory and never persisted or logged.

## Architecture

```text
├── scripts/
│   └── seed-met.ts             # Global CC0 Met seed (--dry-run supported)
├── supabase/migrations/        # 8 ordered SQL migrations
└── src/
    ├── app/
    │   ├── (tabs)/             # layout + Home, Binder, Capture, Social, Profile, Shop
    │   ├── api/                # capture, packs, cards, account, friends, trades, reports, blocks
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── manifest.ts
    │   └── not-found.tsx
    ├── components/
    │   ├── ui/                 # Button, Modal, Avatar, SegmentedControl, PageIntro, Toasts
    │   ├── card/               # TradingCard, CardBack, FinishOverlay, CardDetailModal
    │   ├── home/               # daily pack, featured card, recent cards, wishlist radar
    │   ├── shop/               # PackShopScreen, 3D ShopBoosterPack + themes
    │   ├── intro/              # IntroTour spotlight tour
    │   ├── binder/             # BinderScreen, CollectionProgress, CollectionShowcase, CardGrid
    │   ├── capture/            # CaptureScreen, CropCanvas, LocalDiscoveryForm, MintingRevealModal, EtiquetteModal
    │   ├── social/             # SocialScreen, TradeBuilderModal, TradeRequestCard, ReportModal, FriendQrModal, FriendsPanel, WishlistMatches, GalleryWall
    │   ├── profile/            # ProfileScreen, CosmeticsShelf, SettingsPanel, AccountModal
    │   ├── layout/             # BottomNav
    │   ├── providers/          # ThemeProvider, AuthProvider, AuthGate, GameProvider (live Supabase or local guest)
    │   └── pwa/                # ServiceWorkerRegistrar
    ├── hooks/                  # useCountdown, useHydrated, useModalDismiss
    ├── lib/
    │   ├── supabase/           # client.ts, server.ts, admin.ts (server-only)
    │   ├── image/processCapture.ts
    │   ├── share/exportCardPng.ts
    │   ├── geo.ts, card-mapper.ts, api-client.ts, constants.ts, selectors.ts, utils.ts
    │   ├── card.ts, card-inspect.ts, intro-tour.ts
    │   ├── local-catalog.ts, local-guest.ts (no-config guest mode)
    │   └── mock-data.ts (static cosmetic reward names)
    ├── server/                 # every file starts with import "server-only"
    │   ├── errors.ts, auth.ts, finish.ts, rate-limit.ts, vision.ts
    │   ├── card-records.ts
    │   ├── account.service.ts, capture.service.ts, pack.service.ts, trade.service.ts
    │   ├── moderation.service.ts, friends.service.ts
    └── types/
        ├── database.ts
        ├── api.ts
        └── game.ts
```

## Data & art

- The repo contains **no artwork image files**. Remote public-domain images load through Next.js image optimization.
- The live catalog and user state come from Supabase. `mock-data.ts` now only provides the static cosmetics definitions used for collection rewards; artwork records are no longer shown from mock data.
- The database is seeded globally from The Met Open Access: 79 department highlights (Asian Art 12, Arts of Africa 6, Arts of Oceania 5, Arts of the Americas 6, Islamic Art 8, Egyptian Art 5, Greek and Roman Art 5, Ancient Near Eastern Art 4, European Paintings 9, The American Wing 6, Photographs 4, Medieval Art 4, Drawings and Prints 5) plus 18 curated famous CC0 works such as Van Gogh’s Wheat Field with Cypresses and Irises, Cézanne’s The Card Players, Degas’s The Dance Class, Rembrandt’s Aristotle with a Bust of Homer, Vermeer’s Young Woman with a Water Pitcher, Velázquez’s Juan de Pareja, David’s The Death of Socrates, Sargent’s Madame X, Leutze’s Washington Crossing the Delaware, Winslow Homer’s The Gulf Stream, and Hokusai’s Great Wave off Kanagawa. The seed deduplicates by normalized title + maker so duplicate Met object records are not imported twice.
- `artworks` includes `culture`, `period`, `region`, and `object_type`; `artist` and `movement` are optional. The card back's metadata line falls back through movement → period → culture for non-Western works.
- The seed builds two factual sentences from museum metadata, rejects non-CC0 records, and removes placeholder "Unknown artist" credits in favor of culture where available.

## Security & privacy

- RLS + column grants keep finishes, ownership, editions, Verified Visit, tickets, cosmetics, and trades server-managed. Guard triggers add defence in depth.
- `execute_trade` and every economy RPC are executable by `service_role` only; API routes authenticate the caller with the user-scoped server client first.
- Local Discovery records use `license_code = 'LOCAL'` and are never drawn in Archive packs (packs filter `license_code = 'CC0'`).
- Capture photos upload to `capture-photos/<user-id>/<uuid>.(jpg|webp)`; bucket rules enforce JPEG/WebP and 5 MB. Client Canvas re-encoding strips EXIF/GPS before upload.
- Duplicate recycling pays 2 / 3 / 6 / 12 / 24 tickets for Standard / Textured Canvas / Gilded Gold / Holographic Foil / Celestial Filigree.
- **Credentials:** the public schema stores **no email or password columns**, and Placard never asks for an email. A linked account uses the collector's unique username plus a password; Supabase Auth receives a private, non-deliverable `<username>@login.placard.app` login identifier internally and stores only a bcrypt password hash (`encrypted_password`), never the plaintext password, which is never returned to the app. `POST /api/account/link` never logs request bodies, logs only error codes, and returns `Cache-Control: no-store`. The browser stores only Supabase's session cookies (never the password), and form fields stay in memory. On sign-in, the browser talks directly to Supabase Auth over HTTPS.

## Roadmap

- **Phases 1–4 (done):** foundation, data layer, capture + economy + packs, and social/moderation/export features.
- **Runtime:** live Supabase anonymous session, spotlight tour, 3D card viewer, focused Pack Shop, account linking, and per-collector camera warning when configured; local guest mode with the same onboarding, tour, and shop packs when not configured.

## License

MIT — see [LICENSE](./LICENSE).
