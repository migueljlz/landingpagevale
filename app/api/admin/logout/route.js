import { currentAdmin, destroySession } from "@/lib/auth";
import { safe, logError } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = safe(async (req) => {
  const me = await currentAdmin().catch((e) => { logError("cerrar sesión", e); return null; });
  await destroySession();
  if (me) await audit({ type: "logout", user: me.username, headers: req.headers });
  return Response.json({ ok: true });
});
