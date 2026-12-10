import { isAdmin } from "@/lib/auth";
import { refreshCreator, updateCreator, deleteCreator } from "@/lib/creators";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 60;
const deny = () => Response.json({ error: "No autorizado" }, { status: 401 });
const fail = (e) => Response.json({ error: e.message }, { status: 400 });

// Vuelve a leer la página (datos, foto y si el link funciona)
export async function POST(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { platform, id } = await params;
  try {
    const p = await refreshCreator(platform, id);
    refreshPublicPages();
    return p ? Response.json(p) : Response.json({ error: "No existe" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { platform, id } = await params;
  try {
    const p = await updateCreator(platform, id, await req.json());
    refreshPublicPages();
    return p ? Response.json(p) : Response.json({ error: "No existe" }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req, { params }) {
  if (!(await isAdmin())) return deny();
  const { platform, id } = await params;
  try {
    const ok = await deleteCreator(platform, id);
    refreshPublicPages();
    return Response.json({ ok });
  } catch (e) {
    return fail(e);
  }
}
