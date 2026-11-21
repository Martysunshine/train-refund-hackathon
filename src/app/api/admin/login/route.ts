import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, createSessionCookieValue, passwordMatches } from "@/lib/admin/auth";
import { clientKey, createRateLimiter, isSameOrigin, json } from "@/lib/http/guards";
import { formString, readForm, seeOther } from "../_shared";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(10, 15 * 60 * 1000);

function isHttps(request: Request): boolean {
  if (request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https") return true;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Operator login: plain form POST with field "password". */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!adminConfigured()) return seeOther("/admin/login");
  if (!allow(clientKey(request))) return seeOther("/admin/login?error=rate");

  const password = formString(await readForm(request), "password");
  if (!password || password.length > 512 || !(await passwordMatches(password))) {
    return seeOther("/admin/login?error=1");
  }

  const session = await createSessionCookieValue();
  const response = new NextResponse(null, { status: 303, headers: { Location: "/admin", "Cache-Control": "no-store" } });
  response.cookies.set(ADMIN_COOKIE, session.value, {
    httpOnly: true,
    secure: isHttps(request),
    sameSite: "strict",
    path: "/",
    maxAge: session.maxAge,
  });
  return response;
}
