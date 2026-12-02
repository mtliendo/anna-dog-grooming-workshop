import assert from "node:assert/strict";
import test from "node:test";
import {
  completedLoginUrl,
  isUnmetAuthenticationRequirements,
  retryLoginUrl,
} from "./auth0-callback-helpers.ts";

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
