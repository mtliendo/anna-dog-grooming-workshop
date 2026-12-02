# Anna's Dog Grooming secure MCP walkthrough — Writer draft

Audience: developers evaluating Anna's Dog Grooming Workshop from the Auth0 Demo Library.
Format: about 2 minute horizontal walkthrough, then vertical cutdowns.
Status: Writer draft for Video Producer, QA Engineer, and Michael approval.

## Writer notes

- The narration is written in a calm, matter-of-fact voice. Avoid upbeat filler, hype, and lines written only to sound clever.
- The audience already knows what MCP is. Do not define the acronym or spend time selling the concept.
- The story starts with a working salon web app. Then it adds the MCP server, tests it in an MCP playground, connects it to Devin, and shows the Auth0 dashboard setup.
- The spoken horizontal track is about 255 words. The edit should leave room for clicks, screen reads, setup cards, dashboard stills, and pauses.
- The main narration shows the clean end-to-end path. Setup failures, tenant misconfiguration, cached OAuth state, and other friction belong in the friction log and production notes. Do not turn them into the demo story.
- Exact setup detail stays on the setup cards and in the Phase 3 README. The narration only names the shape of the setup.
- “Ay-P-I” is intentional wherever the clone should say API. Do not normalize it back to “API” in the spoken lines.
- Writer verification on December 2, 2026: the technical path below matches the `phase-3-mcp` branch, the Demo Library entry, QA's hosted MCP Inspector run, and the pending guide corrections in PR #10.
- Vertical versions must be recomposed for vertical video. Crop or zoom into the relevant portion of the screen. Do not center a horizontal recording inside a vertical canvas with empty space around it.

## Fact basis

Verified against the `phase-3-mcp` branch README, `app/mcp/route.ts`, `lib/mcp-tools.ts`, `components/mcp-panel.tsx`, the Demo Library entry, QA's Anna workshop B-roll summary, the live hosted app, and PR #10 on December 2, 2026:

- Anna's Dog Grooming Workshop is a Next.js salon app. Earlier phases cover Auth0 sign-in, per-customer dog and appointment data, and Google Calendar reminders through Auth0 Token Vault.
- Phase 3 adds a Streamable HTTP MCP server at `/mcp`.
- The server exposes RFC 9728 protected resource metadata under `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp`.
- An unauthenticated call to `/mcp` returns 401 with a `WWW-Authenticate` header pointing at the resource metadata.
- The server verifies the access token with `@auth0/auth0-api-js`. It checks issuer, audience, expiry, scopes, and uses the JWT `sub` as the customer row key.
- The MCP tools are `list_dogs`, `add_dog`, `list_appointments`, and `book_appointment`.
- `list_dogs` and `list_appointments` require `bookings:read`. `add_dog` and `book_appointment` require `bookings:write`.
- `book_appointment` only books a dog already on that customer's roster. Unknown dogs and unknown services return tool errors.
- The salon UI has an **MCP Server Ready** panel with the endpoint, audience, and scope badges. The dashboard refreshes every 8 seconds and the panel also has a **Refresh** button.
- The local client test uses MCP Inspector 2.16.0 through `npm run inspector`. The guide calls for Node.js 24 LTS and warns that Inspector 2.16.0 needs Node.js 24.22.1 or newer.
- PR #10 corrects the local guide to say that the Auth0 API Identifier `http://localhost:3000/mcp` must exist even when the local environment variables use the default values.
- PR #10 also corrects the Inspector path: choose **Add Servers → Add manually**, select **Streamable HTTP**, enter `http://localhost:3000/mcp`, then turn on the server connection.
- The Auth0 dashboard setup covers DCR and CIMD toggles, domain-level sign-in connections, the local or hosted MCP API Identifier, RFC 9068, RS256, `bookings:read`, `bookings:write`, Application Access Policy, default third-party permissions, and RBAC off.
- The hosted app at `https://anna-dog-grooming-workshop.vercel.app/` responded with 200 on December 2, 2026. Its `/mcp` endpoint responded with 401 when unauthenticated.
- QA's hosted MCP Inspector run proves the clean client path after correct authorization: Inspector listed four tools and booked Clover for a December 10 Bath & Brush. The new booking appeared in the signed-in web UI.
- QA's December 2 Devin run proves the hosted Devin path. After the hosted API's default third-party grant included `bookings:read` and `bookings:write`, the consent screen listed both booking permissions and all four tools succeeded in Devin.
- The passing Devin run was a plain OAuth install. QA did not need to type booking scopes into Devin's server setup.
- In the passing Devin run, `list_dogs` returned the four services, `add_dog` added the test dog Clover Devin QA, `book_appointment` booked a December 29 Puppy Intro Trim at 10:30, and `list_appointments` returned that booking. QA deleted the test dog and booking after the run.
- The first Devin attempt failed with `Insufficient scope` because the hosted API's server-side default grant did not yet include the booking scopes. The fix belonged in Auth0, not in the Devin install form.
- The Demo Library entry describes the Devin setup path as adding the hosted `/mcp` URL under **Customize → MCPs**, completing Auth0 consent, then asking Devin to list dogs and book a test visit.

Friction evidence that stays out of the main narration:

- QA hit Auth0 consent `invalid_request` when the dynamically registered Inspector client lacked authorization for the hosted MCP resource.
- QA hit `Service not found: http://localhost:3000/mcp` when the local Auth0 API Identifier did not exist.
- QA hit consent trouble when the browser still had a salon sign-in and Inspector had cached OAuth state.
- The first Devin connection listed only offline access and every tool call failed with `Insufficient scope` until the hosted API's server-side default grant included both booking scopes.
- Earlier guide copy missed the exact Inspector manual-server path, the dedicated QA Google connection, future-date requirements for booking prompts, and the Devin scope-grant requirement.

## At a glance

| Time | Part | What is on screen | Who is talking |
| --- | --- | --- | --- |
| 0:00-0:05 | Hook | Salon dashboard beside the `/mcp` endpoint or 401 response | Voiceover |
| 0:05-0:17 | Starter app | Sign-in, customer dashboard, dog roster, appointments, Calendar card | Voiceover |
| 0:17-0:30 | Add MCP | MCP Server Ready panel, endpoint, audience, scope badges, architecture diagram | Voiceover |
| 0:30-0:45 | OAuth handshake | 401, resource metadata, Auth0 sign-in, consent screen | Voiceover |
| 0:45-1:05 | MCP playground test | Inspector manual server setup, Streamable HTTP, four tools | Voiceover |
| 1:05-1:20 | Agent booking | `list_dogs`, `book_appointment`, Clover's booking, salon UI refresh | Voiceover |
| 1:20-1:36 | Devin harness | Hosted `/mcp` URL, Customize → MCPs, consent, four successful Devin tool calls | Voiceover |
| 1:36-1:56 | Auth0 setup | Dashboard screenshots for toggles, connections, API, permissions, access policy | Voiceover |
| 1:56-2:02 | Why it matters | One HeyGen talking-head beat, maximum 8 seconds | Michael avatar |
| 2:02-2:06 | Close | Anna title card and Demo Library URL | Voiceover |

## Horizontal script

### 0:00-0:05 — Hook

[Open on a split view. Left: the signed-in salon dashboard. Right: the MCP endpoint or a clean 401 response.]

Anna's salon already works in the browser. Phase 3 gives an agent the same customer-scoped access.

### 0:05-0:17 — Starter app

[Show the signed-out landing page, Auth0 Universal Login, then the signed-in dashboard. Introduce Clover before the name matters later: Clover is one dog on the test customer's roster.]

This is Anna's Dog Grooming Workshop. A customer signs in with Auth0, registers dogs, and books visits. Clover is one of the dogs on this test customer's roster. Earlier phases also connect Google Calendar through Auth0 Token Vault.

### 0:17-0:30 — Add MCP

[Show the MCP Server Ready panel. Keep the endpoint, audience, and scope badges readable. Cut to the architecture diagram.]

Phase 3 adds a secure MCP server to the same app. The panel shows the endpoint, the audience, and the two booking scopes. The important part is what is not here. There is no shared static key for an agent to copy.

### 0:30-0:45 — OAuth handshake

[Show the 401 response, then the protected resource metadata. Use simple labels for “metadata,” “register,” “sign in,” and “consent.”]

The first client call has no token. The server returns 401 and points the client to its protected resource metadata. From there, the client can register with Auth0 or use a client metadata document. The customer signs in and approves the booking permissions.

### 0:45-1:05 — MCP playground test

[Show MCP Inspector. Use the corrected flow from PR #10: Add Servers, Add manually, Streamable HTTP, `http://localhost:3000/mcp`, then the connection switch. End on the four-tool list.]

Now test it in an MCP playground. The workshop uses MCP Inspector locally. Add the server manually, choose Streamable HTTP, and connect to the local MCP endpoint. After Auth0 sign-in and consent, Inspector sees four tools: list dogs, add a dog, list appointments, and book an appointment.

### 1:05-1:20 — Agent booking

[Use QA's clean Inspector footage. Show `list_dogs`, then `book_appointment` for Clover. Cut to the salon dashboard as the appointment appears. Keep the tool names and result readable.]

Start with a read. The agent lists the customer's dogs and the service menu. Then ask it to book Clover for a Bath and Brush. The write tool checks `bookings:write`, uses the customer ID from the token, and inserts the visit for that customer only. Refresh the salon UI. The booking is already there.

### 1:20-1:36 — Devin harness

[Use QA's Devin recording. Show the hosted `/mcp` connection, the Auth0 consent screen with both booking permissions, and the four successful tool calls. Keep the setup cause clear: the booking scopes come from the Auth0 API's default third-party grant before the customer connects.]

For a cloud agent, use the hosted MCP endpoint. In Devin, open Customize and add that URL under MCPs. Complete the same Auth0 sign-in and consent. The booking permissions come from the Auth0 API setup, not from extra scopes typed into Devin. In the QA pass, Devin lists the service menu, adds a test dog named Clover Devin QA, books a Puppy Intro Trim, then lists the appointment.

### 1:36-1:56 — Auth0 setup

[Use zoomed dashboard screenshots or a slow pan across captures. Show these in order: Settings → Advanced DCR and CIMD toggles; domain-level connection; Create API modal with the exact local or hosted `/mcp` identifier; Permissions tab with both scopes; Application Access Policy; default third-party permissions; RBAC off. Put exact values on screen. Do not read every value aloud.]

The Auth0 setup is part of the workshop. Enable Dynamic Client Registration and Client ID Metadata Document registration. Promote the sign-in connection to the domain level. Create the MCP Ay-P-I with the exact local or hosted identifier. Add the two booking permissions. Then allow user-delegated access and pre-authorize both scopes for third-party applications. Leave RBAC off for this workshop Ay-P-I.

### 1:56-2:02 — HeyGen beat

[One HeyGen talking-head beat. Maximum 8 seconds. Use Michael's ElevenLabs voice line as the lip-sync source. Do not use it as the hook.]

The agent acts as the customer because the customer consented. The token and the scopes enforce that boundary.

### 2:02-2:06 — Close

[Return to the Anna title screen. End on the Demo Library URL.]

Anna's workshop now goes end to end: web app, MCP server, client test, Devin harness, and the Auth0 configuration behind it.

## Vertical cutdowns

[Vertical framing requirement for every clip: recompose each shot for 9:16. Crop or zoom into the active dashboard panel, MCP endpoint, metadata response, consent screen, Inspector server card, tool list, tool result, Devin MCP settings, Devin prompt, Auth0 dashboard toggle, or guide section. Use pan-and-scan when needed. Text that matters should be readable on a phone. Do not place the full horizontal recording in the middle of a vertical layout.]

### Clip 1 — From web app to MCP server, 40 seconds

[Open with a tight crop on the signed-in salon dashboard. Cut to the MCP Server Ready panel. Then show the endpoint, audience, and scope badges. End on the architecture diagram with the JWT `sub` path zoomed in.]

Anna's Dog Grooming starts as a normal web app. A customer signs in, registers dogs, and books visits.

Phase 3 adds a secure MCP server to that same app. The MCP panel shows the endpoint, the audience, and the two booking scopes.

The server verifies the agent's token. Then it uses the customer ID inside that token for every database query.

That is how the agent acts as the customer without a shared key.

### Clip 2 — Consent before the agent books, 44 seconds

[Open with a tight crop on the consent screen. Cut to the MCP Inspector tool list, the `book_appointment` call, the result, and the salon UI refresh. Keep Clover's name and the booking result readable.]

Before an agent can book with Anna's MCP server, the customer signs in and consents through Auth0.

The consent screen asks for two booking permissions. Read access lists dogs and appointments. Write access adds dogs and books visits.

In the test, the agent lists the service menu first. Then it books Clover for a Bath and Brush.

The server checks the write scope and uses the customer ID from the token. Refresh the salon UI. The appointment is already there.

### Clip 3 — Test locally, then use Devin, 50 seconds

[Open with a tight crop on MCP Inspector's manual server form. Cut to Streamable HTTP, the localhost endpoint, the connection switch, and the tool list. Then cut to QA's Devin recording: the hosted `/mcp` connection, the consent screen with both booking permissions, and the successful tool calls. Use close crops of the Auth0 dashboard setup cards for the final third.]

The local test uses MCP Inspector. Add the server manually. Choose Streamable HTTP. Connect to the local MCP endpoint. Sign in through Auth0 and approve the booking permissions.

For a cloud harness, use the hosted MCP endpoint. In Devin, open Customize and add that URL under MCPs. Complete consent there too. Do not type extra booking scopes into Devin. They belong in the Auth0 API's default third-party grant. Then ask Devin to list dogs or book a test visit.

The setup behind it is explicit. Enable DCR and CIMD. Promote the sign-in connection. Create the MCP Ay-P-I. Add both booking permissions. Allow user-delegated access and pre-authorize those scopes.

That is the full path from app to agent.

## Production notes

- Use QA's verified Anna B-roll for the salon web flow and the hosted MCP Inspector success path.
- Use QA's Devin recording for the hosted Devin path. It proves all four tools after the server-side scope fix: https://app.devin.ai/sessions/5ed791b8d98540fab03aad5dfbce7857?testRecording=02678b51-5d03-4089-95c3-a5e5f9167fbd
- Do not tell viewers to type booking scopes into Devin's install form. The passing path is a plain OAuth install. The scopes belong in the Auth0 API's default third-party permissions.
- The final video should show the clean path. Do not use failed `invalid_request`, `Service not found`, `Insufficient scope`, stale OAuth, or empty-consent frames except internally as friction evidence.
- The setup issues are friction-log material. Do not make them part of the getting-started narration.
- Use the dashboard screenshots in `docs/screenshots/` when they match the current tenant UI. Capture fresh dashboard footage if the Auth0 UI or tenant labels changed.
- Keep the exact Auth0 values on screen or in the guide. Do not read the full tenant domain, exact callback URL, or exact audience aloud unless the edit needs it.
- Do not show access tokens, refresh tokens, passwords, client secrets, database connection strings, or real credential values.
- Blur or cover test email addresses, full Auth0 user IDs, and any tenant values Michael does not want public.
- Crop browser chrome, recording overlays, taskbars, off-topic tabs, and localhost chrome where possible.
- Keep the distinction visible between the salon web sign-in and the MCP client's Auth0 consent. They are related but not the same step.
- Read `bookings:read` as “bookings read.” Read `bookings:write` as “bookings write.”
- Read `list_dogs` as “list dogs,” `add_dog` as “add dog,” `list_appointments` as “list appointments,” and `book_appointment` as “book appointment.”
- Read `/mcp` as “the M-C-P endpoint” unless it appears inside a full URL on screen.
- Read `npm run inspector` as “npm run inspector.”
- Read `http://localhost:3000/mcp` as “localhost port three thousand slash M-C-P” if it must be spoken. Prefer leaving it on screen.
- Write spoken API as “Ay-P-I” so the clone pronounces it correctly.
- Enable the platform AI-generated or altered-content label if this is published with the cloned voice or HeyGen avatar.
