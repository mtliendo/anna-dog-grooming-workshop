import { createHmac, timingSafeEqual } from "node:crypto";

const RETRY_MARKER = "_reauth";
const CALENDAR_ACCOUNT = "_calendarAccount";
export const CALENDAR_CONNECT_STATUS = "calendarConnect";
export const CALENDAR_ACCOUNT_CHANGED = "account-changed";

/** @param {string} domain */
export function myAccountAudience(domain) {
  const host = new URL(`https://${domain.trim().replace(/^https?:\/\//i, "")}`).hostname;
  return `https://${host}/me/`;
}

/** @param {string} sub @param {string} secret */
function calendarAccountProof(sub, secret) {
  return createHmac("sha256", secret).update("calendar-connect:").update(sub).digest("hex");
}

/** @param {unknown} error */
export function isUnmetAuthenticationRequirements(error) {
  if (!error || typeof error !== "object") return false;
  const current = /** @type {{ code?: unknown, cause?: { code?: unknown }, message?: unknown }} */ (error);
  return (
    current.code === "unmet_authentication_requirements" ||
    current.cause?.code === "unmet_authentication_requirements" ||
    (typeof current.message === "string" &&
      current.message.includes("unmet_authentication_requirements"))
  );
}

/** @param {string | undefined} returnTo @param {string} baseUrl */
export function retryLoginUrl(returnTo, baseUrl) {
  const target = new URL(returnTo || "/", baseUrl);
  if (target.origin !== new URL(baseUrl).origin || target.searchParams.has(RETRY_MARKER)) {
    return null;
  }
  target.searchParams.set(RETRY_MARKER, "1");
  const login = new URL("/auth/login", baseUrl);
  login.searchParams.set("prompt", "login");
  login.searchParams.set("returnTo", target.pathname + target.search + target.hash);
  return login;
}

/** @param {URL} connectUrl @param {string} sub @param {string} secret */
export function retryCalendarConnectUrl(connectUrl, sub, secret) {
  const target = new URL(connectUrl);
  const returnTo = new URL(target.searchParams.get("returnTo") || "/", target.origin);
  if (returnTo.origin !== target.origin || returnTo.searchParams.has(RETRY_MARKER)) {
    return null;
  }
  returnTo.searchParams.set(RETRY_MARKER, "1");
  target.searchParams.set("returnTo", returnTo.pathname + returnTo.search + returnTo.hash);
  target.searchParams.set(CALENDAR_ACCOUNT, calendarAccountProof(sub, secret));
  return retryLoginUrl(target.pathname + target.search, target.origin);
}

/**
 * @param {string | undefined} returnTo
 * @param {string} baseUrl
 * @param {{sub?: string, secret?: string}} [account]
 */
export function completedLoginUrl(returnTo, baseUrl, account) {
  const target = new URL(returnTo || "/", baseUrl);
  if (target.origin !== new URL(baseUrl).origin) return new URL("/", baseUrl);
  if (target.pathname === "/auth/connect" && target.searchParams.has(CALENDAR_ACCOUNT)) {
    const proof = Buffer.from(target.searchParams.get(CALENDAR_ACCOUNT) || "");
    const expected = Buffer.from(
      account?.sub && account.secret ? calendarAccountProof(account.sub, account.secret) : "",
    );
    if (!expected.length || proof.length !== expected.length || !timingSafeEqual(proof, expected)) {
      const home = new URL("/", baseUrl);
      home.searchParams.set(CALENDAR_CONNECT_STATUS, CALENDAR_ACCOUNT_CHANGED);
      return home;
    }
    target.searchParams.delete(CALENDAR_ACCOUNT);
  }
  target.searchParams.delete(RETRY_MARKER);
  return target;
}
