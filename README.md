![AI Security for the Everyday Dev — Anna's Dog Grooming Workshop](docs/screenshots/header-banner.png)

# Anna's Dog Grooming — Phase 3

Anna already has a salon website where customers register their dogs and book visits. Now she wants those same customers to book from Devin, without a shared key or access to anyone else's appointments. Start with the web app, add its MCP server, test a booking in Inspector, then make one from Devin.

## 1. Start with the salon web app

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

Open [the local salon](http://localhost:3000), sign in as a test customer, add a dog, and book an available future slot. Use that same sign-in in Inspector so you can verify the new booking appears alongside this one. If you configured Token Vault in Phase 2, connect Calendar and check that the reminder keeps the salon's local time.

![Phase 2 connected Google Calendar reminders](docs/screenshots/app-04-phase2-calendar-connected.png)

---

## 2. Add the salon's MCP server

The Phase 3 branch supplies the server code. `app/mcp/route.ts` mounts the Streamable HTTP endpoint and verifies the caller's Auth0 token. `lib/mcp-tools.ts` wraps the salon's data operations with booking scopes and finds rows using the verified customer's `sub`. Now register that resource in Auth0.

<details>
<summary>How a tool call reaches the salon database</summary>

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

</details>

### Auth0 Dashboard setup

Do this by hand. No CLI, no Management API.

#### 1. Enable DCR & CIMD

**Settings → Advanced**

Toggle **ON**:

- **Dynamic Client Registration (DCR)**
- **Client ID Metadata Document (CIMD) Registration** — if your MCP client uses CIMD

Both toggles **auto-save immediately**. No extra Save click on this page.

![Auth0 Advanced settings with DCR and CIMD toggled on](docs/screenshots/auth0-dcr.png)

The 2026 MCP spec prefers Client ID Metadata Documents; DCR stays as the workshop-friendly fallback.

#### 2. Promote connections to domain level

Dynamically registered MCP clients cannot use a connection that is only enabled for *Anna's Dog Grooming*. Domain-level is what lets Cursor / Claude / Inspector actually log the customer in. Promote the sign-in connection you'll use for the MCP test.

- For email and password, go to **Authentication → Database → Username-Password-Authentication**.
- For Google sign-in, go to **Authentication → Social** and select the connection your salon uses to sign in with Google. On demo-showcase, the Anna QA application's dedicated Google connection is already domain-level; don't change the shared `google-oauth2`.

Toggle **Promote Connection to Domain Level** **ON**, then click **Save** at the bottom.

![Username-Password-Authentication with Promote Connection to Domain Level on](docs/screenshots/auth0-domain-connection.png)

#### 3. Create the MCP API

**Applications → APIs → + Create API**

| Field | Value |
| --- | --- |
| Name | `Anna's Dog Grooming MCP` |
| Identifier | `http://localhost:3000/mcp` |
| JSON Web Token Profile | **RFC 9068** |
| Signing Algorithm | **RS256** |

For local development, create or reuse the API with the exact identifier `http://localhost:3000/mcp`. Do this even when `MCP_PUBLIC_URL` and `AUTH0_MCP_AUDIENCE` are unset: the app defaults to this local audience but cannot register it in Auth0. An existing hosted API (including `https://anna-dog-grooming-workshop.vercel.app/mcp`) is a separate resource and does not authorize localhost. If Auth0 reports `access_denied: Service not found: http://localhost:3000/mcp` after discovery, check this field in the same tenant as `AUTH0_DOMAIN`.

![Saved local MCP API access-token settings: RFC 9068 and RS256](docs/screenshots/auth0-api-create.png)

#### 4. Add permissions

Go to **Applications → APIs → your local MCP API → Permissions** and add:

| Permission | Description |
| --- | --- |
| `bookings:read` | List dogs and appointments |
| `bookings:write` | Add a dog or book a visit |

![Local MCP API Permissions tab with bookings:read and bookings:write](docs/screenshots/auth0-api-permissions.png)

#### 5. Set default user-delegated permissions and leave RBAC off

Go to **Applications → APIs → your local MCP API → Settings**. Scroll to **Application Access Policy** and **Default Permissions for third-party applications**.

1. **Application Access Policy → User-delegated Access** → **All apps allowed**
2. **Default Permissions for third-party applications → User-delegated Access** → **Authorized - Pick and choose permissions**
3. Select both **`bookings:read`** and **`bookings:write`**
4. Click **Save**

![Local MCP API: All apps allowed and Authorized - Pick and choose permissions for user-delegated access](docs/screenshots/auth0-api-third-party-access.png)

> **This is the key unlock.** Registration can succeed even if the registered client has no permission to use the API. Set the default on the **local** API so a fresh Inspector registration can request both scopes. This is user-delegated access, not a machine-to-machine grant to the salon's Regular Web Application.

On the same **Settings** tab, under **RBAC Settings**, leave **Enable RBAC** off. With RBAC on, a workshop user without the matching role won't get the booking scopes.

![Local MCP API Settings with Enable RBAC off](docs/screenshots/auth0-api-rbac.png)

#### 6. Check Google and Token Vault settings if using Calendar

1. **Authentication → Social → your dedicated Google connection → Settings**: select **Authentication and Connected Accounts for Token Vault**. Under **Permissions**, enable **Offline Access** and **Calendar.Events**, and leave the separate **Calendar** box unchecked. Under **Applications → Applications → your salon app → Connections**, enable the dedicated connection for the app.

   ![Dedicated Google connection with Authentication and Connected Accounts for Token Vault selected and Offline Access checked](docs/screenshots/auth0-google-connected-accounts.png)

   ![Google connection Permissions: Offline Access and Calendar.Events checked, full Calendar unchecked](docs/screenshots/auth0-google-calendar-events.png)

   ![Salon's Connections tab with anna-workshop-qa-google enabled](docs/screenshots/auth0-google-app-connection.png)

2. **Applications → APIs → My Account API**: click **Activate** if it's not already active.

   ![Auth0 My Account API listed as an active system API](docs/screenshots/auth0-my-account-api.png)

3. **Applications → Applications → your salon app → Settings → Advanced Settings → Grant Types**: enable **Token Vault**, **Authorization Code**, and **Refresh Token**.

   ![Grant Types showing Authorization Code, Refresh Token, and Token Vault checked](docs/screenshots/auth0-token-vault-grant.png)

4. **Applications → Applications → your salon app → API Access → Auth0 My Account API → User-delegated Access**: grant `create:me:connected_accounts`.

   ![Salon's API Access tab showing one delegated permission granted for Auth0 My Account API](docs/screenshots/auth0-my-account-api-access.png)

5. **Applications → Applications → your salon app → Settings → Refresh Token**: use expiring, non-rotating refresh tokens. Under **Multi-Resource Refresh Token**, click **Edit Configuration** and include **Auth0 My Account API** with `create:me:connected_accounts` in its policy.

   ![Refresh Token Rotation off with Multi-Resource Refresh Token configuration available](docs/screenshots/auth0-mrrt.png)

   The demo tenant's `refresh_token.policies` contains the entry below. Use your own tenant domain in the audience and keep the trailing `/me/`.

   ```json
   [
     {
       "audience": "https://demo-showcase.us.auth0.com/me/",
       "scope": ["create:me:connected_accounts"]
     }
   ]
   ```

If the salon's Connect button returns 404 before consent, check that `AUTH0_GOOGLE_CONNECTION` names the connection enabled for both this app and Connected Accounts.

### Free-plan hygiene

Each MCP client that dynamically registers counts as **1 application** toward the Free plan's **10-app** limit. Periodically delete unused DCR clients under **Applications → Applications**.

---

## 3. Test the local MCP server in Inspector

### The four tools

| Tool | Scope | What it does |
| --- | --- | --- |
| `list_dogs` | `bookings:read` | Customer's dogs + the service menu |
| `add_dog` | `bookings:write` | `name`, `breed`, optional `notes` |
| `list_appointments` | `bookings:read` | Upcoming visits |
| `book_appointment` | `bookings:write` | `dog_name`, `service`, `date`, `time`, optional `notes` |

Every query is `WHERE user_sub = ?` using the JWT `sub`. Book with an agent, click **Refresh** (or wait 8 seconds) on [http://localhost:3000](http://localhost:3000) — the appointment is already in the web UI.

The **MCP Server Ready** panel on `/` shows the MCP endpoint, Auth0 audience, and both booking scopes once `.env.local` is set. Use the endpoint in the Inspector steps below.

---

### Check discovery

Run both commands while the app is running:

```bash
curl -i http://localhost:3000/mcp
curl -fsS http://localhost:3000/.well-known/oauth-protected-resource
```

The first should return **401 Unauthorized**, with a `WWW-Authenticate` header containing `resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource"`. The second should show `resource` set to `http://localhost:3000/mcp`, your Auth0 issuer in `authorization_servers`, and both booking scopes in `scopes_supported`.

### Connect and book a visit

```bash
npm run inspector   # = npx -y @modelcontextprotocol/inspector@2.16.0
```

The workshop pins Inspector **2.16.0**, which needs **Node.js 24.22.1+** (or 22.23.4+ / 26.12.1+); unpinned `npx @modelcontextprotocol/inspector` pulls whatever is newest and crashes on older Node. `npm run inspector` checks your Node version first and tells you how to fix it.

Before the first Inspector connection, sign out of the local salon in the browser Inspector will use. Click **Sign out** (or open `/auth/logout`). If prompted, confirm **Yes**. Check that the salon shows **Sign in** before connecting. Keep the salon dev server running.

In Inspector, choose **Add Servers → Add manually**, enter a server ID (e.g. `anna-local`), select **Streamable HTTP**, and enter `http://localhost:3000/mcp`. Click **Add**, then turn on the connection switch on the new server card. Inspector follows the 401 and resource metadata into Auth0.

Sign in as the **same customer** you used in the local salon. On demo-showcase, if you use the QA Google account, select **Continue with Google (Workshop QA)**. Accept **List dogs and appointments** and **Add a dog or book a visit** on the Auth0 consent screen.

![Auth0 consent showing the two booking permissions](docs/screenshots/inspector-auth0-consent.png)

In Inspector's **Tools** tab, run `list_dogs` to find your web-app dog and the service menu, then use `add_dog` to add a test dog. Run `book_appointment` with that dog's name, a service from the menu, an available future date (`YYYY-MM-DD`), and a time such as `10:30`. Run `list_appointments` and find the new booking alongside the one you made in the app.

![Inspector Tools tab showing all four tools and successful calls](docs/screenshots/inspector-four-tools.png)

Sign back in to the local salon as the same customer and click **Refresh** on the MCP panel or wait for the next refresh. The Inspector booking should appear in the salon's appointment list.

![The Inspector-created appointment in the salon's appointment list](docs/screenshots/inspector-booking-in-salon.png)

If consent shows `server_error: Internal error` or a stale session, sign out of the salon if you're still signed in (`/auth/logout`). If prompted, confirm **Yes**. Check that the salon shows **Sign in** before connecting. In Inspector, open the server card's **Settings → OAuth Settings → Clear stored OAuth state**, then reconnect.

## 4. Connect it to Devin

Devin cannot reach your `localhost`. Use `https://anna-dog-grooming-workshop.vercel.app/mcp` or your own Vercel deployment. The hosted salon uses a different database; start by signing in to the hosted salon as a test customer and registering a dog there.

In Devin:

1. Open **Customize → MCPs**.
2. Choose **+ → New MCP** for a personal install. Enter a **Server name**, such as `Anna's Dog Grooming`. Devin fills in the slug automatically.
3. Set **Transport type** to **HTTP** for the Streamable HTTP endpoint.
4. Set **Server URL** to `https://anna-dog-grooming-workshop.vercel.app/mcp`.
5. **Authentication** defaults to **Automatic**; change it to **OAuth**. Under **OAuth credentials**, leave **OAuth client ID** and **OAuth scope** blank.

   ![Devin's New MCP form with an automatic slug, HTTP, and OAuth with both credential fields blank](docs/screenshots/devin-mcp-oauth-scopes.png)

6. Click **Add**. In **Enable MCP integration**, tick **I understand and want to proceed** and click **Add** again to open Auth0 OAuth.

   ![Devin's Enable MCP integration security notice with the acknowledgment checkbox and Add button](docs/screenshots/devin-enable-mcp-dialog.png)

   Use the same account and sign-in method you used in the hosted salon. On the consent screen, check for **View your registered dogs, salon services, and grooming appointments**, **Register a dog and book grooming appointments on your behalf**, and **Allow offline access**, then click **Accept**. Bookings belong to the signed-in customer; another account won't see yours.

   ![Auth0 consent for Devin showing the two booking permissions and Allow offline access](docs/screenshots/devin-mcp-auth0-consent.png)

7. Back in **Customize → MCPs**, open the connected server. Its **Authentication** setting shows **Automatic** even after you chose **OAuth**; that's expected. Check that **Tools & permissions** lists **Add a dog**, **Book an appointment**, **List appointments**, and **List dogs**. In a Devin session, ask it to run `list_dogs` and verify that it returns your dog and the salon's service menu.

   ![Devin's connected MCP server with all four tools listed under Tools & permissions](docs/screenshots/devin-mcp-connected.png)

8. Ask Devin: “List Anna's grooming services, then book my dog for a Bath & Brush at 11:00 on an available future date.” The screenshot uses `2026-12-30` as an example; use a date that's still in the future and available. Check that the new appointment appears in the **hosted** salon dashboard under the same account.

   ![Devin's four tool calls alongside the matching dog and appointment in the hosted salon](docs/screenshots/devin-mcp-booking.png)

For organization use, select the organization and choose **Add custom MCP**. Use **Personal access** so learners connect as their own customers. If you choose **Organization access**, use a service account because the connection is shared.

**Already connected before the hosted grant was fixed?** Devin can't add scopes to a server that's already connected. Remove the server from **Customize → MCPs** and add it again using the OAuth steps above to approve both booking permissions.

**Hosted Auth0 setup:** The workshop deployment already has both booking scopes enabled for new third-party clients. If you deploy your own, go to **Applications → APIs → your hosted MCP API → Settings**. Set **Application Access Policy → User-delegated Access** to **All apps allowed**, leave **RBAC Settings → Enable RBAC** off, and set **Default Permissions for third-party applications → User-delegated Access** to **Authorized - Pick and choose permissions** with both `bookings:read` and `bookings:write` selected. This is the grant Auth0 calls **Default for third-party clients**. If it has no booking scopes, a newly registered client may see only **Allow offline access**, even when it requests the booking scopes. Inspector can then report **Additional permissions not granted**, and Devin tool calls can fail with **Insufficient scope**. Fix the default on the **hosted** API, not an existing Inspector client or grant.

<details>
<summary>Optional: deploy the workshop yourself</summary>

1. Create a Vercel project from this repo on the `phase-3-mcp` branch, and a Neon Postgres database (Vercel can't keep `./data/anna-grooming.db`).
2. In Auth0, create a Regular Web Application with callback `https://<your-app>.vercel.app/auth/callback` (plus `https://<your-app>.vercel.app` for Allowed Logout URLs and Web Origins), enable the **Token Vault** grant, grant **Auth0 My Account API** (`create:me:connected_accounts`) under **User-delegated Access**, turn on expiring non-rotating refresh tokens with MRRT including **Auth0 My Account API**, and create an API whose Identifier is `https://<your-app>.vercel.app/mcp`, set up like the local one (same scopes, default third-party permissions, RBAC off).
3. Set the Vercel env vars: the usual Auth0 values, `APP_BASE_URL=https://<your-app>.vercel.app`, `DATABASE_URL`, and optionally `AUTH0_GOOGLE_CONNECTION` (if your tenant uses a dedicated Google connection name) and `SALON_TIME_ZONE` (e.g. `America/Chicago`). Leave `MCP_PUBLIC_URL` and `AUTH0_MCP_AUDIENCE` unset; they default to `APP_BASE_URL`.
4. Sign out of the hosted salon first, then add `https://<your-app>.vercel.app/mcp` to your agent and sign in when it asks (see the consent troubleshooting note under **Browser OAuth + consent**).
</details>

## Optional: other clients

### Cursor

Set `mcpServers.anna-dog-grooming.url` to `http://localhost:3000/mcp` in `~/.cursor/mcp.json`.

### Claude Desktop / Claude Code

Add a server with `type: "http"` and `url: "http://localhost:3000/mcp"` in the MCP client configuration.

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

### Browser OAuth + consent

The first time Cursor, Claude, MCP Inspector, or Grok Bot connects, it opens a browser. Sign in as the **same customer** you used at [http://localhost:3000](http://localhost:3000). If you're testing with the Anna QA Google account on demo-showcase, choose **Continue with Google (Workshop QA)**, not the shared Google button. Approve the two booking permissions on the consent screen (**List dogs and appointments** and **Add a dog or book a visit**).

The JWT `sub` is the row key. A different account means an empty book — that's isolation working, not a broken server.

If Auth0 instead says the client is **not authorized to access resource server**, confirm the local API's **Default Permissions for third-party applications** include both booking scopes. A per-client grant for the Inspector registration takes precedence over the default, so check that grant too if the registered client has one.

If the consent page shows **`server_error: Internal error`**, sign out of the salon if you're still signed in (`/auth/logout`). If prompted, confirm **Yes**. Check that the salon shows **Sign in** before connecting. Clear the client's saved login (MCP Inspector: the **Settings** button on the server card → **OAuth Settings** → **Clear stored OAuth state**), then reconnect.

### Prompts to try (all four tools)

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

### Verify in the salon UI + isolation bonus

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
