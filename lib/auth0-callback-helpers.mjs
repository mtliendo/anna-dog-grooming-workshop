const RETRY_MARKER = "_reauth";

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

/** @param {URL} connectUrl */
export function retryCalendarConnectUrl(connectUrl) {
  const target = new URL(connectUrl);
  const returnTo = new URL(target.searchParams.get("returnTo") || "/", target.origin);
  if (returnTo.origin !== target.origin || returnTo.searchParams.has(RETRY_MARKER)) {
    return null;
  }
  returnTo.searchParams.set(RETRY_MARKER, "1");
  target.searchParams.set("returnTo", returnTo.pathname + returnTo.search + returnTo.hash);
  return retryLoginUrl(target.pathname + target.search, target.origin);
}

/** @param {string | undefined} returnTo @param {string} baseUrl */
export function completedLoginUrl(returnTo, baseUrl) {
  const target = new URL(returnTo || "/", baseUrl);
  if (target.origin !== new URL(baseUrl).origin) return new URL("/", baseUrl);
  target.searchParams.delete(RETRY_MARKER);
  return target;
}
