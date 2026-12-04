import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  // Optional basic auth on the Surfrider console when CONSOLE_PASSWORD is set.
  const p = req.nextUrl.pathname;
  const pw = process.env.CONSOLE_PASSWORD;
  if (pw && (p.startsWith("/console") || p.startsWith("/api/console"))) {
    const auth = req.headers.get("authorization") ?? "";
    const ok = auth.startsWith("Basic ") && atob(auth.slice(6)).split(":").slice(1).join(":") === pw;
    if (!ok) return new NextResponse("Accès Surfrider requis", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Ecume console"' } });
  }
  if (req.cookies.get("ecume_uid")) return NextResponse.next();
  // First visit: make the id visible to this very request too, then persist it.
  const id = crypto.randomUUID();
  req.cookies.set("ecume_uid", id);
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.set("ecume_uid", id, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
  return res;
}

export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
