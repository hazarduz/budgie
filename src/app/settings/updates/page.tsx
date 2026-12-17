import { requireAdmin } from "@/lib/dal";
import { CURRENT_VERSION, getAppSettings, updateMode } from "@/lib/updater";
import { UpdatesPanel } from "@/components/UpdatesPanel";

export const dynamic = "force-dynamic";

export default async function SettingsUpdatesPage() {
  await requireAdmin();
  const settings = await getAppSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Updates</h1>
        <p className="mt-1 text-sm text-slate-500">
          Check for new Budgie releases and install updates directly when running in Docker.
        </p>
      </div>
      <UpdatesPanel
        initialVersion={CURRENT_VERSION}
        initialMode={updateMode()}
        initialRepo={settings.updateRepo}
        initialAutoCheck={settings.autoCheckUpdates}
        initialHasToken={Boolean(settings.updateGithubToken)}
      />
    </div>
  );
}
