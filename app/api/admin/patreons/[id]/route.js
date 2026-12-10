import { isAdmin } from "@/lib/auth";
import { refreshPatreon, updatePatreon, deletePatreon } from "@/lib/patreon";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 60;
const deny = () => Response.json({ error: "No autorizado" }, { status: 401 });

// Vuelve a leer la página de Patreon (datos, foto y si el link funciona)
export async function POST(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { id } = await params;
  try {
    const p = await refreshPatreon(id);
    refreshPublicPages();
    return p ? Response.json(p) : Response.json({ error: "No existe" }, { status: 404 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

export async function PUT(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { id } = await params;
  try {
    const p = await updatePatreon(id, await req.json());
    refreshPublicPages();
    return p ? Response.json(p) : Response.json({ error: "No existe" }, { status: 404 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

export async function DELETE(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { id } = await params;
  const ok = await deletePatreon(id);
  refreshPublicPages();
  return Response.json({ ok });
}
