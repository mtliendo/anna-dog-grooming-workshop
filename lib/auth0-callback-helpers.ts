const RETRY_MARKER = "_reauth";

export function isUnmetAuthenticationRequirements(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const current = error as { code?: string; cause?: { code?: string }; message?: string };
  return (
    current.code === "unmet_authentication_requirements" ||
    current.cause?.code === "unmet_authentication_requirements" ||
    current.message?.includes("unmet_authentication_requirements") === true
  );
}

export function retryLoginUrl(returnTo: string | undefined, baseUrl: string): URL | null {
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

export function completedLoginUrl(returnTo: string | undefined, baseUrl: string): URL {
  const target = new URL(returnTo || "/", baseUrl);
  if (target.origin !== new URL(baseUrl).origin) return new URL("/", baseUrl);
  target.searchParams.delete(RETRY_MARKER);
  return target;
}
