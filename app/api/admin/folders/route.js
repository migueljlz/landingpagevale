import { currentAdmin } from "@/lib/auth";
import { addFolder, removeFolder, renameFolder, folderLabel, slugFromLink } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { countDeletes } from "@/lib/alerts";

const deny = () => Response.json({ error: "No autorizado" }, { status: 401 });

export const POST = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { link } = await readBody(req);
  const folders = await addFolder(link);
  refreshPublicPages();
  await audit({ type: "carpeta_añadida", user: me.username, detail: slugFromLink(link), headers: req.headers });
  return Response.json({ folders });
});

// Cambia el nombre que ve el público (vacío = el automático)
export const PATCH = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { slug, label } = await readBody(req);
  const folders = await renameFolder(slug, label);
  refreshPublicPages();
  const shown = folderLabel(folders.find((f) => f.slug === slug));
  await audit({ type: "carpeta_renombrada", user: me.username, detail: shown || slug, headers: req.headers });
  return Response.json({ shown });
});

export const DELETE = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { slug } = await readBody(req);
  const res = await removeFolder(slug);
  refreshPublicPages();
  await audit({ type: "carpeta_quitada", user: me.username, detail: `${slug} (${res.removed} perfiles eliminados)`, headers: req.headers });
  await countDeletes(me.username, Math.max(1, res.removed));
  return Response.json(res);
});
