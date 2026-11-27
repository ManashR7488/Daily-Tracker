# Daily Tracker

Split shared costs with your roommates. Add what you buy, the app splits it and keeps a running balance of who owes whom. Installs as an app on your phone and works offline. All data stays on the device.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # money, split and balance logic
npm run build    # production build in dist/
```

## Deploy (GitHub Pages)

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to
`https://<user>.github.io/Daily-Tracker/`.

One-time setup: repo **Settings → Pages → Source: GitHub Actions**. Free Pages needs a public repo.
If the repo is renamed, update `PAGES_BASE` in `vite.config.ts`.

### Other hosts (Netlify, Cloudflare Pages)

Hosts that serve from the domain root need `npm run build:root`, then upload the `dist` folder
(for example by dragging it onto https://app.netlify.com/drop).

Data and fingerprint unlock belong to the website address. When moving between addresses, use
Settings → Save a backup on the old one and Restore from backup on the new one, then turn fingerprint on again.

## How it's built

| Folder | What's in it |
|---|---|
| `src/domain/` | Pure logic with tests: money in paise, keypad maths, equal splits, balances |
| `src/db/` | Dexie (IndexedDB) tables, save/delete functions, and the provider that feeds screens |
| `src/stores/` | Zustand: navigation (tabs + sheets tied to browser history) and toasts |
| `src/features/` | Screens and sheets |
| `src/components/` | Shared UI: sheet, keypad, buttons, rows |

Key rules:

- Money is stored as whole paise (₹1 = 100) to avoid decimal errors.
- Each expense stores every person's exact share when saved, so history never changes later.
- Balances are always calculated, never stored.
- Records are soft-deleted (`deletedAt`), which powers Undo and leaves room for cloud sync later.
- Navigation uses one URL. Opening a sheet adds a history step, so the phone's Back button closes it.

Change the app icon by editing `public/icon.svg`, then run `npm run icons`.

## App lock

Settings → Security turns on a 4-digit PIN, with optional fingerprint / face unlock.

- The PIN is stored only as a salted PBKDF2 hash (`src/lib/pin.ts`). Five wrong tries pause entry for 30s, doubling up to 15 minutes.
- Fingerprint unlock is a passkey (WebAuthn). Each unlock signs a fresh random challenge, and the app checks the signature, origin and the "user verified" flag before opening (`src/lib/passkey.ts`, tested in `passkey.test.ts`).
- The app locks on open and after a chosen time in the background. It pauses that timer while the fingerprint prompt, file picker or share sheet is open.
- Limits, by design: with no server, this keeps out someone holding your unlocked phone. It doesn't encrypt the data. Passkeys belong to the site's domain, so moving off `github.io` means setting up fingerprint again (the PIN keeps working).
- Passkeys need HTTPS or `localhost`. They won't work when testing over `http://192.168…` on your Wi-Fi.
