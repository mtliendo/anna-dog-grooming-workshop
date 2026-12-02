![AI Security for the Everyday Dev — Anna's Dog Grooming Workshop](docs/screenshots/header-banner.png)

# Anna's Dog Grooming — Phase 2

**Token Vault + Google Calendar reminders** · built on Phase 1.

Anna wants every grooming appointment to land on the customer's own Google Calendar. The tempting shortcut is a `google_refresh_token` column in SQLite. **Don't.** Auth0 **Token Vault** holds the Google tokens; this app only ever sees a short-lived access token from `auth0.getAccessTokenForConnection`.

```bash
git checkout phase-2-calendar
npm install
npm run dev
```

Your Phase 1 SQLite file carries over. `lib/db.ts` runs an idempotent `ALTER TABLE ... ADD COLUMN` for `calendar_event_id` and `calendar_event_link` if they are missing.

Screenshots below are from a real workshop tenant. In prose we write **`<YOUR_AUTH0_DOMAIN>`** (for example `your-tenant.us.auth0.com`). The images still show the demo tenant we used while recording — your slug will be different.

Needs **Node.js 20.9 or newer** (24 LTS recommended; `nvm use` reads `.nvmrc`). `npm run dev` stops with a fix-it message on older versions.

If the in-app **Workshop Setup Needed** card is still up, work through it top to bottom:

1. **Environment checklist first.** If any `.env.local` row is marked missing, fill it in (`cp .env.example .env.local` if the file does not exist yet). Also set the Calendar values below; they aren't required for sign-in, so the card doesn't check them. Save and restart `npm run dev`.
2. **Then the Auth0 URLs.** Once every required row is set, paste the callback / logout / CORS values on the application's **URLs** tab (not Settings), press **Enter** so each becomes a **DEV** chip, then **Save**.

| Local Calendar variable | Value in `.env.local` |
| --- | --- |
| `AUTH0_GOOGLE_CONNECTION` | The exact Auth0 connection name from Checkpoint 1. On `demo-showcase.us.auth0.com` with the Anna QA application, set `AUTH0_GOOGLE_CONNECTION=anna-workshop-qa-google`. If omitted, the app uses `google-oauth2`; that only works for Calendar if that connection is configured for Connected Accounts. |
| `SALON_TIME_ZONE` | The salon's IANA time zone, e.g. `SALON_TIME_ZONE=America/Chicago`. If omitted, the app uses the server's time zone. A 9:00 booking is sent to Google as 9:00 in the salon's zone; view the event in that zone to compare. |

---

## What you're building

Before Token Vault is linked, the salon shows a **Connect Google Calendar** card and an **Add Reminder to Calendar** action on each visit:

![Phase 2 — Google Calendar not connected](docs/screenshots/app-03-phase2-calendar-unconnected.png)

After the customer connects, Auth0 Token Vault holds the Google tokens. Appointments grow a **View in Google Calendar** badge from `calendar_event_link` — still no refresh token in SQLite:

![Phase 2 — Token Vault connected with calendar reminder badges](docs/screenshots/app-04-phase2-calendar-connected.png)

---

## Why Phase 1's Google login is not enough

The default Google social connection on a new Auth0 tenant uses **Auth0's shared developer keys**. Those keys are perfect for "can I click Sign in with Google?" in Phase 1.

They do **not**:

- Issue Google **refresh tokens**
- Allow **Token Vault / Connected Accounts**
- Let this app call `GET/POST https://www.googleapis.com/calendar/v3/...`

That starting point looks like this — Token Vault radios exist, **Offline Access** and **Calendar** are still unchecked, and the yellow development-keys banner is still up:

![google-oauth2 before your own keys — Token Vault radios and Calendar scopes](docs/screenshots/09-google-social-scopes-and-token-vault.png)

Phase 2 swaps in **your own Google Cloud OAuth Client ID + Secret**, then turns on Token Vault so `/auth/connect` can store Google tokens in Auth0 — never in `data/anna-grooming.db`.

---

## Architecture

```mermaid
flowchart LR
  UI["Connect Google Calendar"] -->|"/auth/connect?connection=google-oauth2"| SDK["nextjs-auth0 v4\nenableConnectAccountEndpoint"]
  SDK --> MyAccount["Auth0 My Account API\n/me/v1/connected-accounts"]
  MyAccount --> Google["Google OAuth consent"]
  Google --> Vault["Auth0 Token Vault"]
  Book["Book / Add Reminder"] -->|"getAccessTokenForConnection"| Vault
  Book -->|"POST /calendar/v3/calendars/primary/events"| Cal["Google Calendar"]
  Cal -->|"htmlLink"| SQLite["appointments.calendar_event_link"]
```

---

## Google Cloud Console (self-paced)

Do this in [Google Cloud Console](https://console.cloud.google.com/) before touching Auth0 again.

### 1. Create a project

**New Project** — name it something like `Anna Dog Grooming Workshop`, then **Create**.

![Google Cloud — create the workshop project](docs/screenshots/12-gcp-create-project.png)

### 2. Enable the Google Calendar API

**APIs & Services → Library** → search **Google Calendar API** → **Enable**. You should land on a page whose status is **Enabled**.

![Google Calendar API enabled](docs/screenshots/13-gcp-enable-calendar-api.png)

### 3. Branding & Audience (Google Auth Platform)

Open **Google Auth Platform**. On a brand-new project Google first shows **Google Auth Platform not configured yet** with a **Get started** button. Click it and finish the four-step wizard:

1. **App information:** app name (for example `Anna Dog Grooming Workshop`) and **User support email** (pick your own address from the dropdown) → **Next**.
2. **Audience:** **External** → **Next**.
3. **Contact information:** your email address → **Next**.
4. **Finish:** check **I agree to the Google API Services: User Data Policy** → **Continue** → **Create**.

If your project already had Google Auth Platform configured, skip the wizard and check **Branding** for the app name / support email instead.

Then open **Audience** and confirm:

- **User type:** **External**
- **Publishing status:** **Testing**

Under **Test users**, click **+ Add users**, enter the Google account you will sign in with, and **Save**. Confirm it by looking for your email in the **Test users** table. Ignore the counter above the table: right after saving it can read something like `0 users (1 test, -1 other)` even though the user was added.

> **Important Pro Tip — Test users:** you **must** add an email associated with a **real Google / Gmail or Google Workspace account**. Google rejects `+alias` addresses and non-Google-account emails. If Connect fails with a vague "access denied" after consent, this is usually why.

![Google Auth Platform Audience — External, Testing, Test users](docs/screenshots/14-gcp-oauth-audience-testing.png)

### 4. Create the OAuth client

**Google Auth Platform → Clients → Create Client**

- Application type: **Web application**
- Name: `Anna's Dog Grooming Auth0` (or similar)
- **Authorized redirect URI** — this is Auth0's callback, **not** localhost:

  ```
  https://<YOUR_AUTH0_DOMAIN>/login/callback
  ```

Copy the **Client ID** and **Client Secret**.

![OAuth web client with Auth0 /login/callback as the redirect URI](docs/screenshots/15-gcp-oauth-client-redirect-uri.png)

---

## Auth0 Dashboard — 4 checkpoints (November 2026 UI)

Do this by hand. No CLI, no Management API.

### Checkpoint 1 — Configure a Google social connection for Token Vault

1. In **Authentication → Social**, create a Google connection with a dedicated name (e.g. `anna-workshop-google`) and enter your Google **Client ID** and **Client Secret**. In a tenant you own, you can configure the existing `google-oauth2` instead. In a shared tenant, leave the shared connection alone. On demo-showcase, reuse `anna-workshop-qa-google` for the Anna QA application; it is already configured.
2. Select the **second** radio card: **"Authentication and Connected Accounts for Token Vault"** — so Google still works for Phase 1 sign-in *and* for `/auth/connect`.
3. If Auth0 prompts **"Offline Access Required"**, click **Enable & Continue**.
4. Under **Permissions**, verify **Offline Access** is checked.
5. Under **Calendar**, check **Calendar.Events** only. Leave the separate **Calendar** permission unchecked: it grants access to manage whole calendars, not just events.
6. Click **Save Changes**, then enable this connection for your Regular Web Application on the application's **Connections** tab. Set `AUTH0_GOOGLE_CONNECTION` to this connection's name in `.env.local` and restart the app.

![Google connection configured for Authentication and Connected Accounts for Token Vault](docs/screenshots/16-google-social-configured-token-vault.png)

### Checkpoint 2 — Activate the My Account API

`/auth/connect` talks to `https://<YOUR_AUTH0_DOMAIN>/me/v1/connected-accounts`. That is the **My Account API**.

Go to **Applications → APIs** and click **Activate** on the **My Account API** card.

![APIs list — Activate on the My Account API card](docs/screenshots/10-apis-list-initial.png)

After the green toast, you configure permissions from the *application's* **API Access** tab (Checkpoint 4) — even if the system API row does not immediately appear on this APIs list.

### Checkpoint 3 — Enable the Token Vault grant type

**Applications → Applications → Anna's Dog Grooming → Settings → Advanced Settings → Grant Types**

Check **Token Vault**, then click **Save Changes**. Keep **Authorization Code** and **Refresh Token** checked.

![Advanced Settings → Grant Types with Token Vault enabled](docs/screenshots/18-app-grant-types-token-vault-enabled.png)

### Checkpoint 4 — Grant My Account API user-delegated scopes

Still on **Anna's Dog Grooming**, click the **API Access** tab.

Find **Auth0 My Account API (SYSTEM)**. Under **User-delegated Access**, grant `create:me:connected_accounts`. The app does not need the read or delete permissions shown in the screenshot.

![API Access — Auth0 My Account API with 3 connected_accounts permissions](docs/screenshots/19-app-my-account-api-access.png)

On the application's **Settings** tab, use expiring, non-rotating refresh tokens and enable **Multi-Resource Refresh Tokens**. Add **Auth0 My Account API** to its policy with `create:me:connected_accounts` and save. Sign out and back in if you were already using the app, so the session gets a refresh token with the new policy.

### Pro tips

- **Free plan** includes up to **2 Token Vault connections**. Google counts as one. Don't enable every social provider "just in case."
- This app's Connect button already requests `offline_access` and `https://www.googleapis.com/auth/calendar.events`.
- If `/auth/connect` returns `connect account flow failed with status 404` before consent, check that `AUTH0_GOOGLE_CONNECTION` names the connection enabled for both this application and Connected Accounts in Checkpoint 1.
- If Connect fails with a consent or refresh-token error, you are almost always still on Auth0's Google developer keys (Checkpoint 1).
- MFA set to **Always** blocks Token Vault exchanges. Use **Never** for the workshop, or customize MFA with an Action.

---

## Try it

1. Sign in at [http://localhost:3000](http://localhost:3000).
   If an older session still cannot retrieve a connected-account access token, sign out and sign back in before retrying.
2. Click **Connect Google Calendar**. If you haven't granted access yet, expect Google to ask **“View and edit events on all your calendars.”** Click **Allow** to return to the salon. If Google also asks to **permanently delete** calendars, cancel, uncheck **Calendar** in Checkpoint 1, and try again.

   ![Google Calendar consent: “View and edit events on all your calendars” with the Allow button](docs/screenshots/google-calendar-events-consent.png)
3. Book a visit for an available future date at 9:00 (or click **Add Reminder to Calendar** on an existing Phase 1 appointment).
4. The appointment card grows a **View in Google Calendar ↗** badge from the event's `htmlLink`.
5. Open the event and verify its start time in the salon's configured time zone.

If Google isn't connected yet, booking still succeeds. The reminder button explains what the tenant still needs.

---

## Code tour — the Phase 1 diff

### `lib/auth0.ts`

```ts
export const auth0 = new Auth0Client({
  enableConnectAccountEndpoint: true, // mounts /auth/connect
  authorizationParameters: {
    audience: `https://${process.env.AUTH0_DOMAIN}/me/`,
    scope: "openid profile email offline_access create:me:connected_accounts",
  },
});
```

The Connect button hits:

```
/auth/connect?connection=<YOUR_GOOGLE_CONNECTION_NAME>&returnTo=/&scopes=openid&scopes=profile&scopes=email&scopes=offline_access&scopes=https://www.googleapis.com/auth/calendar.events
```

### `lib/google-calendar.ts`

```ts
const { token } = await auth0.getAccessTokenForConnection({
  connection: GOOGLE_CONNECTION,
});

await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: JSON.stringify({ summary, start, end }),
});
```

The Google refresh token never touches this process. SQLite only stores `calendar_event_id` / `calendar_event_link`.

### `lib/db.ts`

Idempotent migration so a Phase 1 database keeps working:

```ts
await ensureColumn(db, "appointments", "calendar_event_id", "TEXT");
await ensureColumn(db, "appointments", "calendar_event_link", "TEXT");
```

---

## After the workshop / keep building

Phase 2 put reminders on a human's calendar. Phase 3 lets an **AI agent** book as that same customer — OAuth 2.1 + DCR, never a shared API key.

```bash
git checkout phase-3-mcp
npm install
npm run dev
```

---

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm test     # Node.js version check
```
