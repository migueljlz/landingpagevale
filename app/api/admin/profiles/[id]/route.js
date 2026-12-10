import { isAdmin } from "@/lib/auth";
import { updateProfile, deleteProfile } from "@/lib/store";
import { cleanProfile } from "@/lib/validate";
import { refreshPublicPages } from "@/lib/refresh";

export async function PUT(req, { params }) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  try {
    const p = await updateProfile(id, cleanProfile(await req.json()));
    refreshPublicPages();
    return p ? Response.json(p) : Response.json({ error: "No existe" }, { status: 404 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

export async function DELETE(req, { params }) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const ok = await deleteProfile(id);
  refreshPublicPages();
  return Response.json({ ok });
}
