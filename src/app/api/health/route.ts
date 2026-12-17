import { NextResponse } from "next/server";
import { CURRENT_VERSION } from "@/lib/updater";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { ok: true, version: CURRENT_VERSION },
    { headers: { "Cache-Control": "no-store" } }
  );
}
