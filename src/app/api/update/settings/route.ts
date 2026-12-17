import { NextRequest, NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/dal";
import { getAppSettings, updateAppSettings } from "@/lib/updater";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getOptionalSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = await getAppSettings();
  return NextResponse.json({
    updateRepo: settings.updateRepo,
    autoCheckUpdates: settings.autoCheckUpdates,
    hasUpdateGithubToken: Boolean(settings.updateGithubToken),
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getOptionalSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const updated = await updateAppSettings(body);
    return NextResponse.json({
      updateRepo: updated.updateRepo,
      autoCheckUpdates: updated.autoCheckUpdates,
      hasUpdateGithubToken: Boolean(updated.updateGithubToken),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
