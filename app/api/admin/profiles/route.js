import { currentAdmin } from "@/lib/auth";
import { createProfile } from "@/lib/store";
import { cleanProfile } from "@/lib/validate";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const profile = await createProfile(cleanProfile(await readBody(req)));
  refreshPublicPages();
  await audit({ type: "perfil_creado", user: me.username, detail: profile.name, headers: req.headers });
  return Response.json(profile);
});
