import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/dal";
import { checkForUpdate, getAppSettings } from "@/lib/updater";

export const dynamic = "force-dynamic";

// GET /api/update/check — admin-only.
export async function GET() {
  const session = await getOptionalSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only an admin can check for updates." },
      { status: 403 }
    );
  }

  const settings = await getAppSettings();
  try {
    const result = await checkForUpdate(settings.updateRepo, settings.updateGithubToken);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
