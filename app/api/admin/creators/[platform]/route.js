import { isAdmin } from "@/lib/auth";
import { addCreators } from "@/lib/creators";

// Añade links (uno por línea). El admin luego lee cada página con POST /api/admin/creators/[platform]/[id]
export async function POST(req, { params }) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { platform } = await params;
  const { links } = await req.json().catch(() => ({}));
  try {
    return Response.json(await addCreators(platform, links));
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
