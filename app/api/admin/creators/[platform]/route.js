import { currentAdmin } from "@/lib/auth";
import { addCreators } from "@/lib/creators";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";

// Añade links (uno por línea). El admin luego lee cada página con POST /api/admin/creators/[platform]/[id]
export const POST = safe(async (req, { params }) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { platform } = await params;
  const { links } = await readBody(req);
  const res = await addCreators(platform, links);
  if (res.added.length)
    await audit({ type: "creadoras_añadidas", user: me.username, detail: `${platform}: ${res.added.map((a) => a.vanity).join(", ")}`, headers: req.headers });
  return Response.json(res);
});
