import { currentAdmin } from "@/lib/auth";
import { getProfiles, getClicks, storageStatus, getAdmins, getCreators, CREATOR_PLATFORMS } from "@/lib/store";
import { telegramConfigured, getFolders, folderLabel } from "@/lib/telegramSync";
import { getAdminStats } from "@/lib/stats";
import LoginForm from "@/components/LoginForm";
import AdminPanel from "@/components/AdminPanel";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const me = await currentAdmin();
  if (!me) return <LoginForm />;
  const [profiles, clicks, folders, extra, ...lists] = await Promise.all([getProfiles(), getClicks(), getFolders(), getAdmins(), ...CREATOR_PLATFORMS.map(getCreators)]);
  const creators = Object.fromEntries(CREATOR_PLATFORMS.map((pl, i) => [pl, lists[i].map((p) => ({ ...p, clicks: Number(clicks[p.id]) || 0 }))]));
  const admins = [
    { username: process.env.ADMIN_USER, isSuper: true },
    ...extra.map(({ username, createdAt, createdBy, lastLogin }) => ({ username, createdAt, createdBy, lastLogin, isSuper: false })),
  ];
  return (
    <AdminPanel
      initial={profiles.map((p) => ({ ...p, clicks: Number(clicks[p.id]) || 0 }))}
      storage={storageStatus()}
      folders={folders.map((f) => ({ ...f, shown: folderLabel(f) }))}
      admins={admins}
      me={me}
      tgReady={telegramConfigured()}
      creators={creators}
      stats={await getAdminStats().catch(() => null)}
    />
  );
}
