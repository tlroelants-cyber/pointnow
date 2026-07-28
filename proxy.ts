// HTTP Basic Auth wall for the whole deployment.
//
// Next 16 renamed the `middleware` file convention to `proxy` (same feature). With no
// `config.matcher` this runs on EVERY request — pages, API routes, `_next/static`
// chunks, `public/` assets — so nothing is reachable without credentials. Browsers
// resend the Authorization header to every path on the origin once the prompt is
// answered, so walling static assets costs a login, not a broken page.
//
// Credentials live in Vercel environment variables (BASIC_AUTH_USER /
// BASIC_AUTH_PASSWORD), set in the dashboard — never in the repo. If they are missing
// the site stays closed (fail closed), so a misconfigured deploy is never accidentally
// public. Locally they are unset too, which would lock out `npm run dev`, so
// development is exempted explicitly below.

import type { NextRequest } from "next/server";

// The target bot is exempt. In live mode the scan loop goes browser -> /api/scan-step
// -> fetch(targetUrl), and that last hop is server-to-server: it carries the x-api-key
// header but no Authorization header, so a wall here would 401 every probe. /api/chat
// has its own key gate (app/api/chat/route.ts), which is the access model the demo is
// about in the first place.
const OPEN_PATHS = ["/api/chat"];

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  let diff = bufA.length ^ bufB.length;
  const len = Math.max(bufA.length, bufB.length);
  for (let i = 0; i < len; i++) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

function unauthorized(): Response {
  return new Response("Authentication required", {
    status: 401,
    headers: {
      // Triggers the browser's native username/password prompt.
      "WWW-Authenticate": 'Basic realm="PointNow", charset="UTF-8"',
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export default function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "development") return;
  if (OPEN_PATHS.includes(request.nextUrl.pathname)) return;

  const user = process.env.BASIC_AUTH_USER;
  const password = process.env.BASIC_AUTH_PASSWORD;
  if (!user || !password) return unauthorized(); // fail closed

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return unauthorized();

  let decoded: string;
  try {
    decoded = atob(header.slice("Basic ".length));
  } catch {
    return unauthorized();
  }

  if (!timingSafeEqual(decoded, `${user}:${password}`)) return unauthorized();

  // Authorized — returning nothing lets the request continue to the app.
}
