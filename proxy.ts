import { NextResponse, type NextRequest } from "next/server";
import { getAuth0 } from "@/lib/auth0";
import { retryCalendarConnectUrl } from "@/lib/auth0-callback-helpers.mjs";
import { isAuth0Configured } from "@/lib/config";

/**
 * Next.js 16 uses `proxy.ts` (the successor to `middleware.ts`).
 * Auth0 v4 still mounts /auth/login, /auth/logout, /auth/callback, and
 * /auth/profile through `auth0.middleware()`. Until `.env.local` is filled
 * in we pass the request through so the Setup Checklist can render.
 */
export async function proxy(request: NextRequest) {
  if (!isAuth0Configured()) {
    return NextResponse.next();
  }

  const auth0 = getAuth0();
  const response = await auth0.middleware(request);
  if (
    request.method === "GET" &&
    request.nextUrl.pathname === "/auth/connect" &&
    response.status === 401 &&
    await response.clone().text() === "Failed to retrieve a connected account access token."
  ) {
    const session = await auth0.getSession(request);
    const secret = process.env.AUTH0_SECRET;
    if (session?.user.sub && secret) {
      const retry = retryCalendarConnectUrl(new URL(request.url), session.user.sub, secret);
      if (retry) return NextResponse.redirect(retry);
    }
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|icon.svg).*)",
  ],
};
