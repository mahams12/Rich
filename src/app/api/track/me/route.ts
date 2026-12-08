import { NextResponse } from "next/server";
import { hashIp, requestIp } from "@/lib/analytics";

// Returns the caller's hashed IP so the admin dashboard can filter the
// owner's own events out of every aggregate — including historical ones.
// The hash is computed for the requester only; nothing here leaks anyone
// else's identity.
export async function GET(req: Request) {
  const ip = requestIp(req);
  return NextResponse.json({ ok: true, ipHash: ip ? await hashIp(ip) : null });
}
