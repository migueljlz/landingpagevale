import { currentAdmin } from "@/lib/auth";
import { refreshCreator, updateCreator, deleteCreator } from "@/lib/creators";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { countDeletes } from "@/lib/alerts";

export const maxDuration = 60;
const deny = () => Response.json({ error: "No autorizado" }, { status: 401 });
const missing = () => Response.json({ error: "No existe" }, { status: 404 });
const log = (req, me, type, platform, p) =>
  audit({ type, user: me.username, detail: `${platform}: ${p.name || p.vanity}`, headers: req.headers });

// Vuelve a leer la página (datos, foto y si el link funciona)
export const POST = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { platform, id } = await params;
  const p = await refreshCreator(platform, id);
  refreshPublicPages();
  if (!p) return missing();
  await log(req, me, "creadora_revisada", platform, p);
  return Response.json(p);
});

export const PUT = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { platform, id } = await params;
  const p = await updateCreator(platform, id, await readBody(req));
  refreshPublicPages();
  if (!p) return missing();
  await log(req, me, "creadora_editada", platform, p);
  return Response.json(p);
});

export const DELETE = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { platform, id } = await params;
  const gone = await deleteCreator(platform, id);
  refreshPublicPages();
  if (gone) {
    await log(req, me, "creadora_borrada", platform, gone);
    await countDeletes(me.username);
  }
  return Response.json({ ok: Boolean(gone) });
});
