import { currentAdmin } from "@/lib/auth";
import { syncFolder } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const maxDuration = 300;

// Sincroniza UNA carpeta (el admin llama una vez por carpeta, en orden)
export const POST = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { slug } = await readBody(req);
  const res = await syncFolder(slug);
  refreshPublicPages();
  await audit({
    type: "sync", user: me.username, headers: req.headers,
    detail: `${res.folder || slug}: ${res.added.length} nuevos, ${res.updated} actualizados, ${res.removed.length} eliminados`,
  });
  return Response.json(res);
});
