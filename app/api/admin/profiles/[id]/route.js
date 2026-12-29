import { currentAdmin } from "@/lib/auth";
import { updateProfile, deleteProfile } from "@/lib/store";
import { cleanProfile } from "@/lib/validate";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { countDeletes } from "@/lib/alerts";

const deny = () => Response.json({ error: "No autorizado" }, { status: 401 });

export const PUT = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { id } = await params;
  const p = await updateProfile(id, cleanProfile(await readBody(req)));
  refreshPublicPages();
  if (!p) return Response.json({ error: "No existe" }, { status: 404 });
  await audit({ type: "perfil_editado", user: me.username, detail: p.name, headers: req.headers });
  return Response.json(p);
});

export const DELETE = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return deny();
  const { id } = await params;
  const gone = await deleteProfile(id);
  refreshPublicPages();
  if (gone) {
    await audit({ type: "perfil_borrado", user: me.username, detail: gone.name, headers: req.headers });
    await countDeletes(me.username);
  }
  return Response.json({ ok: Boolean(gone) });
});
