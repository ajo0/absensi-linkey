# FormSheet — Student Check-In Pass

Mobile-first student registration & attendance check-in pass with a tactile bottom tear-off ticket stub, instant validation, an admin responses view (`/admin`), and zero-login Google Sheets integration.

## Local Development

```bash
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

## Production Build & Publish

1. Build the client bundle:
   ```bash
   npm run build
   ```
2. Set environment variables (see `.env.example`):
   - `NODE_ENV=production`
   - `PORT=3000`
   - `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` (recommended for `/admin` access across restarts)
   - Optional Google Sheets sync: `GOOGLE_APPS_SCRIPT_URL` or Service Account credentials (`GOOGLE_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_NAME`)
3. Start the production server:
   ```bash
   npm start
   ```

## Scripts

- `npm run dev` — Start development server on port 3000
- `npm run build` — Build production frontend into `dist/`
- `npm start` — Run production Express server (`NODE_ENV=production` serves `dist/`)
- `npm run lint` — TypeScript typecheck (`tsc --noEmit`)
