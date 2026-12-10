import { currentAdmin, hashPassword, USERNAME_RE } from "@/lib/auth";
import { getAdmins, saveAdmins } from "@/lib/store";

const publicList = (list) => [
  { username: process.env.ADMIN_USER, isSuper: true },
  ...list.map(({ username, createdAt, createdBy, lastLogin }) => ({ username, createdAt, createdBy, lastLogin, isSuper: false })),
];

export async function GET() {
  if (!(await currentAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  return Response.json({ admins: publicList(await getAdmins()) });
}

// Crear un administrador (lo puede hacer cualquier admin)
export async function POST(req) {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { username: raw, password } = await req.json().catch(() => ({}));
  const username = String(raw || "").trim().toLowerCase();
  if (!USERNAME_RE.test(username))
    return Response.json({ error: "Usuario: 3 a 32 caracteres, solo minúsculas, números y _" }, { status: 400 });
  if (typeof password !== "string" || password.length < 10)
    return Response.json({ error: "La contraseña debe tener al menos 10 caracteres" }, { status: 400 });
  const list = await getAdmins();
  if (username === process.env.ADMIN_USER?.toLowerCase() || list.some((a) => a.username === username))
    return Response.json({ error: "Ese usuario ya existe" }, { status: 400 });
  list.push({ username, passHash: hashPassword(password), createdAt: new Date().toISOString(), createdBy: me.username });
  await saveAdmins(list);
  return Response.json({ admins: publicList(list) });
}

// Borrar un administrador. El súper admin (variables de entorno) nunca se puede borrar.
export async function DELETE(req) {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { username } = await req.json().catch(() => ({}));
  if (username === process.env.ADMIN_USER) return Response.json({ error: "El súper admin no se puede eliminar" }, { status: 403 });
  if (username === me.username) return Response.json({ error: "No puedes eliminarte a ti mismo" }, { status: 400 });
  const list = (await getAdmins()).filter((a) => a.username !== username);
  await saveAdmins(list);
  return Response.json({ admins: publicList(list) });
}
