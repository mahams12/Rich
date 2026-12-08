import { NextResponse } from "next/server";

// Sets or clears the nx_no_track cookie on the parent domain so the opt-out
// applies across every subdomain (admin.*, www.*, bare domain). POST {off:true}
// to exclude this browser from analytics; {off:false} re-enables tracking.
export async function POST(req: Request) {
  let off = true;
  try {
    const body = (await req.json()) as { off?: unknown };
    if (body && body.off === false) off = false;
  } catch { /* empty body = opt out */ }

  const host = new URL(req.url).hostname;
  const parts = host.split(".");
  // Only share the cookie when the host has a registrable parent domain —
  // localhost/IPs get a host-only cookie instead.
  const domain = parts.length >= 3 ? `.${parts.slice(-2).join(".")}` : undefined;

  const res = NextResponse.json({ ok: true, optedOut: off });
  const cookie = `nx_no_track=${off ? "1" : ""}; Path=/; Max-Age=${off ? 31536000 : 0}; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
  res.headers.append("Set-Cookie", cookie);
  return res;
}
