import assert from "node:assert/strict";
import test from "node:test";
import {
  completedLoginUrl,
  isUnmetAuthenticationRequirements,
  myAccountAudience,
  retryLoginUrl,
  retryCalendarConnectUrl,
} from "./auth0-callback-helpers.mjs";

test("uses the lowercase Auth0 hostname in the My Account API audience", () => {
  assert.equal(myAccountAudience("Demo-Showcase.US.Auth0.COM"), "https://demo-showcase.us.auth0.com/me/");
  assert.equal(myAccountAudience(" HTTPS://Demo-Showcase.US.Auth0.COM/ "), "https://demo-showcase.us.auth0.com/me/");
});

test("retries unmet authentication requirements once with a fresh login", () => {
  const error = { cause: { code: "unmet_authentication_requirements" } };
  assert.equal(isUnmetAuthenticationRequirements(error), true);
  assert.equal(isUnmetAuthenticationRequirements({ code: "access_denied" }), false);
  const retry = retryLoginUrl("/?source=calendar", "http://localhost:3000");
  assert.equal(retry?.searchParams.get("prompt"), "login");
  assert.equal(retry?.searchParams.get("returnTo"), "/?source=calendar&_reauth=1");
  assert.equal(
    retryLoginUrl(retry?.searchParams.get("returnTo") || "/", "http://localhost:3000"),
    null,
  );
});

test("removes the retry marker after successful login and rejects external redirects", () => {
  assert.equal(
    completedLoginUrl("/?source=calendar&_reauth=1", "http://localhost:3000").href,
    "http://localhost:3000/?source=calendar",
  );
  assert.equal(retryLoginUrl("https://unrelated.example", "http://localhost:3000"), null);
  assert.equal(
    completedLoginUrl("https://unrelated.example", "http://localhost:3000").href,
    "http://localhost:3000/",
  );
});

test("resumes the original Calendar Connect request after reauthenticating once", () => {
  const origin = "http://localhost:3000";
  const connect = new URL("/auth/connect?connection=test-google&scopes=offline_access&scopes=calendar.events", origin);
  const account = { sub: "auth0|original-customer", secret: "test-secret" };
  const retry = retryCalendarConnectUrl(connect, account.sub, account.secret);
  assert.equal(retry?.searchParams.get("prompt"), "login");
  const resumed = completedLoginUrl(retry?.searchParams.get("returnTo"), origin, account);
  assert.equal(resumed.pathname, connect.pathname);
  assert.equal(resumed.searchParams.get("connection"), "test-google");
  assert.deepEqual(resumed.searchParams.getAll("scopes"), connect.searchParams.getAll("scopes"));
  assert.equal(retryCalendarConnectUrl(resumed, account.sub, account.secret), null);
  assert.equal(completedLoginUrl(resumed.searchParams.get("returnTo"), origin).href, origin + "/");
});

test("blocks Calendar Connect when reauthentication changes the salon account", () => {
  const origin = "http://localhost:3000";
  const connect = new URL("/auth/connect?connection=test-google", origin);
  const retry = retryCalendarConnectUrl(connect, "auth0|original-customer", "test-secret");
  const returnTo = retry?.searchParams.get("returnTo");
  assert.ok(returnTo);
  assert.equal(returnTo.includes("original-customer"), false);
  assert.equal(
    completedLoginUrl(returnTo, origin, {
      sub: "auth0|different-customer",
      secret: "test-secret",
    }).href,
    origin + "/?calendarConnect=account-changed",
  );
});
