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
