import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdmin } from "@/lib/admin/auth";
import { isSameOrigin, json } from "@/lib/http/guards";

export const dynamic = "force-dynamic";

/**
 * Operator logout. An expired session still gets its cookie cleared and lands on the
 * login page (a 401 would strand the operator on a JSON page).
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const wasAdmin = await isAdmin();
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: wasAdmin ? "/admin/login?done=logout" : "/admin/login", "Cache-Control": "no-store" },
  });
  response.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
