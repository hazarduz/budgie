import { NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/dal";
import {
  CURRENT_VERSION,
  collectUpdateHelpers,
  getAppSettings,
  getLastUpdateResult,
  updateMode,
} from "@/lib/updater";

export const dynamic = "force-dynamic";

// GET /api/update/status — admin-only. Also tidies up any finished update
// helper container and records its outcome to AppSettings.
export async function GET() {
  const session = await getOptionalSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only an admin can check update status." },
      { status: 403 }
    );
  }

  const { running } = await collectUpdateHelpers();
  const [last, settings] = await Promise.all([getLastUpdateResult(), getAppSettings()]);

  return NextResponse.json(
    {
      mode: updateMode(),
      version: CURRENT_VERSION,
      running,
      last,
      settings: {
        updateRepo: settings.updateRepo,
        autoCheckUpdates: settings.autoCheckUpdates,
        hasUpdateGithubToken: Boolean(settings.updateGithubToken),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
