![AI Security for the Everyday Dev — Anna's Dog Grooming Workshop](docs/screenshots/header-banner.png)

# Anna's Dog Grooming — Phase 3

**Secure MCP server for AI agents** · built on Phase 1 + Phase 2.

Anna's customers want Grok, Cursor, Claude Desktop, or Claude Code to manage their dogs and book visits **as them**. No shared static API key. The agent is an OAuth 2.1 client that dynamically registers with Auth0, the customer consents, and every tool call is scoped to the `sub` on the verified JWT.

```bash
git checkout phase-3-mcp
npm install
npm run dev
```

The salon UI, SQLite file, and Google Calendar reminders from earlier phases keep working.

Needs **Node.js 20.9 or newer** for the app, and **Node.js 24.22.1+** (or 22.23.4+) for MCP Inspector below, so use **Node.js 24 LTS** (`nvm use` reads `.nvmrc`). `npm run dev` stops with a fix-it message on older versions.

If the in-app **Workshop Setup Needed** card is still up, work through it top to bottom:

1. **Environment checklist first.** If any `.env.local` row is marked missing, fill it in (`cp .env.example .env.local` if the file does not exist yet), save, and restart `npm run dev`. The Auth0 URLs below do nothing until these values are real.
2. **Then the Auth0 URLs.** Once every required row is set, paste the callback / logout / CORS values on the application's **URLs** tab (not Settings), press **Enter** so each becomes a **DEV** chip, then **Save**.

Screenshots below are from a real workshop tenant. In prose we write **`<YOUR_AUTH0_DOMAIN>`** (for example `your-tenant.us.auth0.com`). The images still show the demo tenant we used while recording — your slug will be different.

Before signing in, activate **Auth0 My Account API** under **Applications → APIs** and grant `create:me:connected_accounts` under your salon application's **API Access → Auth0 My Account API → User-delegated Access**. The salon requests this permission at login, even if you skip Google Calendar reminders.

### Local Calendar environment

If you're starting here and want Google Calendar reminders, first complete the [Phase 2 Google Cloud and Token Vault setup](https://github.com/mtliendo/anna-dog-grooming-workshop/tree/phase-2-calendar#google-cloud-console-self-paced). Then set these values in `.env.local` and restart `npm run dev`:

| Variable | Value |
| --- | --- |
| `AUTH0_GOOGLE_CONNECTION` | The name of the Google social connection enabled for Connected Accounts and for your Regular Web Application. With the Anna QA application on `demo-showcase.us.auth0.com`, use `AUTH0_GOOGLE_CONNECTION=anna-workshop-qa-google`; leave the shared Google connection unchanged. If omitted, the app tries `google-oauth2`. |
| `SALON_TIME_ZONE` | The salon's IANA time zone, e.g. `SALON_TIME_ZONE=America/Chicago`. If omitted, app reminders use the server's time zone. Compare the booking and the Google event in the same zone: a 9:00 booking should be 9:00 in the salon's zone. |

In Auth0, go to **Authentication → Social → your dedicated Google connection → Settings → Permissions → Calendar**. Enable **Calendar.Events** only and leave **Calendar** unchecked. The connection's Google scopes apply even when signing in from Inspector; the salon's **Connect Google Calendar** flow already requests only the events scope for Calendar. If you haven't granted access yet, expect Google to ask **“View and edit events on all your calendars.”** Click **Allow** to continue. If Google also asks to **permanently delete** calendars, cancel, uncheck **Calendar**, and retry.

![Google Calendar consent: “View and edit events on all your calendars” with the Allow button](docs/screenshots/google-calendar-events-consent.png)

If an older salon session still cannot retrieve a connected-account access token, sign out and sign back in before retrying **Connect Google Calendar**.

---

## What you're building

The signed-in salon with Token Vault connected, plus the **MCP Server Ready** panel — `http://localhost:3000/mcp`, RFC 9728 metadata, `bookings:read` / `bookings:write`, and an 8-second live refresh. Mochi's Puppy Intro Trim below was booked by an AI agent.

![Phase 3 MCP Server Ready panel with dogs and an agent-booked appointment](docs/screenshots/app-05-phase3-mcp-panel.png)

Phase 2 context — the same customer after Google Calendar is linked via Auth0 Token Vault:

![Phase 2 connected Google Calendar reminders](docs/screenshots/app-04-phase2-calendar-connected.png)

---

## Architecture

```mermaid
sequenceDiagram
  participant Agent as AI agent
  participant PRM as /.well-known/oauth-protected-resource
  participant Auth0 as Auth0 (DCR + consent)
  participant MCP as /mcp
  participant DB as SQLite (user_sub)

  Agent->>MCP: tools/call (no token)
  MCP-->>Agent: 401 WWW-Authenticate resource_metadata=...
  Agent->>PRM: GET RFC 9728 metadata
  PRM-->>Agent: resource + authorization_servers + scopes
  Agent->>Auth0: DCR (or CIMD) + browser login + consent
  Auth0-->>Agent: JWT access token (aud=/mcp, sub=customer)
  Agent->>MCP: Authorization Bearer JWT
  MCP->>MCP: ApiClient.verifyAccessToken
  MCP->>DB: list / insert WHERE user_sub = sub
  Note over DB: Refresh localhost:3000 — the new row is already there
```

| Piece | Role |
| --- | --- |
| `app/mcp/route.ts` | Streamable MCP endpoint |
| `app/.well-known/oauth-protected-resource` | RFC 9728 metadata (root) |
| `app/.well-known/oauth-protected-resource/mcp` | RFC 9728 metadata for resource `…/mcp` |
| `@auth0/auth0-api-js` `ApiClient` | JWKS verification of `iss`, `aud`, `exp` |
| `mcp-handler` `withMcpAuth` | 401 + `WWW-Authenticate: Bearer resource_metadata="…"` |

---

## Local vs tunnel

| Who | `MCP_PUBLIC_URL` | Audience / API Identifier |
| --- | --- | --- |
| Self-paced (Cursor, Claude Code, Inspector) | *(omit — defaults to `APP_BASE_URL`)* | `http://localhost:3000/mcp` |
| Speaker / cloud agent (Grok Bot) | `https://xyz.trycloudflare.com` | `https://xyz.trycloudflare.com/mcp` |

Web login stays on `http://localhost:3000`. Only the MCP resource identifier changes for the tunnel.

```
MCP_PUBLIC_URL=https://xyz.trycloudflare.com
AUTH0_MCP_AUDIENCE=https://xyz.trycloudflare.com/mcp
```

---

## Auth0 Dashboard setup (November 2026 UI)

Do this by hand. No CLI, no Management API.

### 1. Enable DCR & CIMD

**Settings → Advanced**

Toggle **ON**:

- **Dynamic Client Registration (DCR)**
- **Client ID Metadata Document (CIMD) Registration** — if your MCP client uses CIMD

Both toggles **auto-save immediately**. No extra Save click on this page.

![Settings → Advanced with DCR and CIMD toggled on](docs/screenshots/20-tenant-advanced-dcr-enabled.png)

The 2026 MCP spec prefers Client ID Metadata Documents; DCR stays as the workshop-friendly fallback.

### 2. Promote connections to domain level

Dynamically registered MCP clients cannot use a connection that is only enabled for *Anna's Dog Grooming*. Domain-level is what lets Cursor / Claude / Inspector actually log the customer in. Promote the sign-in connection you'll use for the MCP test.

- For email and password, go to **Authentication → Database → Username-Password-Authentication**.
- For Google sign-in, go to **Authentication → Social** and select the connection your salon uses to sign in with Google. On demo-showcase, the Anna QA application's dedicated Google connection is already domain-level; don't change the shared `google-oauth2`.

Toggle **Promote Connection to Domain Level** **ON**, then click **Save** at the bottom.

![Username-Password-Authentication with Promote Connection to Domain Level on](docs/screenshots/21-db-connection-domain-level.png)

### 3. Create the MCP API

**Applications → APIs → + Create API**

| Field | Value |
| --- | --- |
| Name | `Anna's Dog Grooming MCP` |
| Identifier | `http://localhost:3000/mcp` (or `https://<your-tunnel>/mcp` if you set `MCP_PUBLIC_URL`) |
| JSON Web Token Profile | **RFC 9068** |
| Signing Algorithm | **RS256** |

For local development, create or reuse the API with the exact identifier `http://localhost:3000/mcp`. Do this even when `MCP_PUBLIC_URL` and `AUTH0_MCP_AUDIENCE` are unset: the app defaults to this local audience but cannot register it in Auth0. An existing hosted API (including `https://anna-dog-grooming-workshop.vercel.app/mcp`) is a separate resource and does not authorize localhost. If Auth0 reports `access_denied: Service not found: http://localhost:3000/mcp` after discovery, check this field in the same tenant as `AUTH0_DOMAIN`.

![Create API modal — RFC 9068 and identifier /mcp](docs/screenshots/22-create-mcp-api-modal.png)

### 4. Add permissions

On the new API's **Permissions** tab, add:

| Permission | Description |
| --- | --- |
| `bookings:read` | List dogs and appointments |
| `bookings:write` | Add a dog or book a visit |

![MCP API Permissions tab with bookings:read and bookings:write](docs/screenshots/23-mcp-api-permissions.png)

### 5. Application Access Policy — the unlock everyone misses

Stay on the API and open the **Settings** tab. Scroll to **Application Access Policy** and **Default Permissions for third-party applications**.

1. **Application Access Policy → User-delegated Access** → **All apps allowed**
2. **Default Permissions for third-party applications → User-delegated Access** → **Authorized - Pick and choose permissions**
3. Select both **`bookings:read`** and **`bookings:write`**
4. Click **Save**

![Application Access Policy All apps allowed and Authorized pick-and-choose permissions](docs/screenshots/24-mcp-api-application-access-authorized.png)

> **This is the key unlock.** Registration can succeed even if the registered client has no permission to use the API. Set the default on the **local** API so a fresh Inspector registration can request both scopes. This is user-delegated access, not a machine-to-machine grant to the salon's Regular Web Application.

> Leave **RBAC Settings → Enable RBAC** off for this API. With RBAC on, Auth0 drops any scope the user has no role for, so the consent screen lists no permissions and the token again arrives without `bookings:*`.

### Free-plan hygiene

Each MCP client that dynamically registers counts as **1 application** toward the Free plan's **10-app** limit. Periodically delete unused DCR clients under **Applications → Applications**.

---

## Four tools, scoped to `sub`

| Tool | Scope | What it does |
| --- | --- | --- |
| `list_dogs` | `bookings:read` | Customer's dogs + the service menu |
| `add_dog` | `bookings:write` | `name`, `breed`, optional `notes` |
| `list_appointments` | `bookings:read` | Upcoming visits |
| `book_appointment` | `bookings:write` | `dog_name`, `service`, `date`, `time`, optional `notes` |

Every query is `WHERE user_sub = ?` using the JWT `sub`. Book with an agent, click **Refresh** (or wait 8 seconds) on [http://localhost:3000](http://localhost:3000) — the appointment is already in the web UI.

The **MCP Server Ready** panel on `/` shows the MCP endpoint, Auth0 audience, and both booking scopes once `.env.local` is set. Use the client snippets below to connect.

---

## Client snippets

### Cursor — `~/.cursor/mcp.json`

```json
{
  "mcpServers": {
    "anna-dog-grooming": {
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

Cursor discovers Auth0 from `/.well-known/oauth-protected-resource`, registers, and opens the browser.

### MCP Inspector

```bash
npm run inspector   # = npx -y @modelcontextprotocol/inspector@2.16.0
```

The workshop pins Inspector **2.16.0**, which needs **Node.js 24.22.1+** (or 22.23.4+ / 26.12.1+); unpinned `npx @modelcontextprotocol/inspector` pulls whatever is newest and crashes on older Node. `npm run inspector` checks your Node version first and tells you how to fix it.

Before the first Inspector connection, sign out of the local salon in the browser Inspector will use. Click **Sign out** (or open `/auth/logout`). If prompted, confirm **Yes**. Check that the salon shows **Sign in** before connecting. Keep the salon dev server running.

In Inspector, choose **Add Servers → Add manually**, enter a server ID (e.g. `anna-local`), select **Streamable HTTP**, and enter `http://localhost:3000/mcp`. Click **Add**, then turn on the connection switch on the new server card. Inspector follows the 401 and resource metadata into Auth0.

### Claude Desktop / Claude Code

```json
{
  "mcpServers": {
    "anna-dog-grooming": {
      "type": "http",
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

### Hosted MCP server (Vercel)

Optional, for connecting a cloud agent (for example Devin under **Customize → MCPs**) without a tunnel. The local workshop steps above don't change.

1. Create a Vercel project from this repo on the `phase-3-mcp` branch, and a Neon Postgres database (Vercel can't keep `./data/anna-grooming.db`).
2. In Auth0, create a Regular Web Application with callback `https://<your-app>.vercel.app/auth/callback` (plus `https://<your-app>.vercel.app` for Allowed Logout URLs and Web Origins), enable the **Token Vault** grant, grant **Auth0 My Account API** (`create:me:connected_accounts`) under **User-delegated Access**, turn on expiring non-rotating refresh tokens with MRRT including **Auth0 My Account API**, and create an API whose Identifier is `https://<your-app>.vercel.app/mcp`, set up like the local one (same scopes, default third-party permissions, RBAC off).
3. Set the Vercel env vars: the usual Auth0 values, `APP_BASE_URL=https://<your-app>.vercel.app`, `DATABASE_URL`, and optionally `AUTH0_GOOGLE_CONNECTION` (if your tenant uses a dedicated Google connection name) and `SALON_TIME_ZONE` (e.g. `America/Chicago`). Leave `MCP_PUBLIC_URL` and `AUTH0_MCP_AUDIENCE` unset; they default to `APP_BASE_URL`.
4. Sign out of the hosted salon first, then add `https://<your-app>.vercel.app/mcp` to your agent and sign in when it asks (see the consent troubleshooting note under **Browser OAuth + consent**).

### Cloud agents (Grok Bot)

```bash
npx cloudflared tunnel --url http://localhost:3000
```

Then in `.env.local`:

```
MCP_PUBLIC_URL=https://YOUR-TUNNEL.trycloudflare.com
AUTH0_MCP_AUDIENCE=https://YOUR-TUNNEL.trycloudflare.com/mcp
```

Create (or update) the Auth0 API Identifier to that same audience. Add `https://YOUR-TUNNEL.trycloudflare.com/auth/callback` on the **URLs** tab only if the *web* login also goes through the tunnel. For MCP-only tunnels, the API Identifier is the important match.

---

## Test your MCP server

### 1. Optional 401 + RFC 9728 sanity check

Before connecting an agent, prove unauthenticated calls are rejected and that clients get pointed at Auth0:

```bash
curl -i http://localhost:3000/mcp
```

Look for `HTTP/1.1 401 Unauthorized` and a `WWW-Authenticate: Bearer` header containing `resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource"`. That 401 is the handshake — MCP clients follow `resource_metadata` into RFC 9728, then DCR / consent. No token, no tools.

### 2. Browser OAuth + consent

The first time Cursor, Claude, MCP Inspector, or Grok Bot connects, it opens a browser. Sign in as the **same customer** you used at [http://localhost:3000](http://localhost:3000). If you're testing with the Anna QA Google account on demo-showcase, choose **Continue with Google (Workshop QA)**, not the shared Google button. Approve the two booking permissions on the consent screen (**List dogs and appointments** and **Add a dog or book a visit**).

The JWT `sub` is the row key. A different account means an empty book — that's isolation working, not a broken server.

If Auth0 instead says the client is **not authorized to access resource server**, confirm the local API's **Default Permissions for third-party applications** include both booking scopes. A per-client grant for the Inspector registration takes precedence over the default, so check that grant too if the registered client has one.

If the consent page shows **`server_error: Internal error`**, sign out of the salon if you're still signed in (`/auth/logout`). If prompted, confirm **Yes**. Check that the salon shows **Sign in** before connecting. In Inspector, open the server card's **Settings → OAuth Settings → Clear stored OAuth state**, then reconnect.

### 3. Prompts to try (all four tools)

**Read dogs + service menu** (`list_dogs` · `bookings:read`)

> "What dogs do I have registered at Anna's Dog Grooming, and what services are on the menu?"

**Read upcoming bookings** (`list_appointments` · `bookings:read`)

> "Do I have any upcoming grooming appointments scheduled?"

**Register a new dog** (`add_dog` · `bookings:write`)

> "Register my dog Maple — she's a Cockapoo who gets nervous around loud dryers."

**Book a visit** (`book_appointment` · `bookings:write`)

> "Book Maple for a Puppy Intro Trim on [a future date in YYYY-MM-DD format] at 10:30 with a note to go slow on her paws."

**Chain multiple tools** (`list_dogs` → `add_dog` → `book_appointment`)

> "Check Anna's service menu, add my Golden Retriever Biscuit if he isn't registered yet, and book him a Bath & Brush on [another future date in YYYY-MM-DD format] at 14:00."

### 4. Verify in the salon UI + isolation bonus

Switch back to [http://localhost:3000](http://localhost:3000). The dashboard auto-refreshes every **8 seconds**, or click **Refresh** on the MCP panel. Maple, Biscuit, and the new visits should already be on that customer's roster.

**Bonus — 30-second isolation check:** open an incognito window at [http://localhost:3000](http://localhost:3000), sign up / sign in as a **second** customer, and confirm the roster and appointment book are empty. Every query is `WHERE user_sub = ?` using the JWT `sub`.

---

## Extra Credit: Chaining MCP + Token Vault

Phase 2 already writes calendar reminders from the **web** session via Token Vault. Want `book_appointment` in MCP to do the same?

Auth0 can exchange the **incoming MCP access token** for a Google token without this app storing anything:

```ts
import { ApiClient } from "@auth0/auth0-api-js";

const api = new ApiClient({
  domain: process.env.AUTH0_DOMAIN!,
  audience: process.env.AUTH0_MCP_AUDIENCE!,
  clientId: process.env.AUTH0_CLIENT_ID!,
  clientSecret: process.env.AUTH0_CLIENT_SECRET!,
});

const { accessToken: google } = await api.getAccessTokenForConnection({
  connection: GOOGLE_CONNECTION,
  accessToken: incomingMcpJwt, // the agent's bearer token
});
```

Dashboard extras for this exchange:

1. The MCP API needs a **Custom API Client** (**Applications → APIs → Anna's Dog Grooming MCP → Add Application**) with the **Token Vault** grant.
2. The customer must have already clicked **Connect Google Calendar** in Phase 2 (or you initiate Connected Accounts from the agent).
3. Call `createAppointmentReminder` from `lib/google-calendar.ts` with that Google access token, then `saveCalendarEvent`.

Same SQLite row, same `htmlLink` badge — now written by the agent.

---

## Code tour

- `lib/auth0-mcp.ts` — `ApiClient({ domain, audience })` + `verifyAccessToken({ accessToken })`
- `app/mcp/route.ts` — `createMcpHandler` + `withMcpAuth(..., { required: true })`
- `lib/mcp-tools.ts` — four tools, `requireScopes("bookings:read"|"bookings:write")`, `sub` isolation
- Well-known routes reuse `generateProtectedResourceMetadata` from `mcp-handler`

---

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run inspector  # MCP Inspector 2.16.0 (Node.js 24.22.1+)
npm test           # Node.js version check
```
