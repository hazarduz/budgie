import { NextRequest, NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/dal";
import { applyUpdate } from "@/lib/updater";

export const dynamic = "force-dynamic";

// POST /api/update/apply { version: string } — admin-only.
export async function POST(req: NextRequest) {
  const session = await getOptionalSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only an admin can apply updates." },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => null)) as { version?: unknown } | null;
  const version = typeof body?.version === "string" ? body.version.trim() : "";
  if (!version) {
    return NextResponse.json({ error: "version is required" }, { status: 400 });
  }

  try {
    const result = await applyUpdate(version);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
