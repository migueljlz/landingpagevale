import { isAdmin } from "@/lib/auth";
import { getProfiles, getClicks, storageStatus } from "@/lib/store";
import { telegramConfigured, getFolders } from "@/lib/telegramSync";
import LoginForm from "@/components/LoginForm";
import AdminPanel from "@/components/AdminPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) return <LoginForm />;
  const [profiles, clicks, folders] = await Promise.all([getProfiles(), getClicks(), getFolders()]);
  return (
    <AdminPanel
      initial={profiles.map((p) => ({ ...p, clicks: Number(clicks[p.id]) || 0 }))}
      storage={storageStatus()}
      folders={folders}
      tgReady={telegramConfigured()}
    />
  );
}
