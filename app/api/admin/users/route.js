import { currentAdmin, hashPassword, USERNAME_RE } from "@/lib/auth";
import { getAdmins, saveAdmins } from "@/lib/store";
import { safe, readBody } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { alertAdmin, countDeletes } from "@/lib/alerts";

const publicList = (list) => [
  { username: process.env.ADMIN_USER, isSuper: true },
  ...list.map(({ username, createdAt, createdBy, lastLogin }) => ({ username, createdAt, createdBy, lastLogin, isSuper: false })),
];
const onlySuper = () => Response.json({ error: "Solo el súper admin puede crear o eliminar administradores" }, { status: 403 });

export const GET = safe(async () => {
  if (!(await currentAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  return Response.json({ admins: publicList(await getAdmins()) });
});

// Crear un administrador (solo el súper admin)
export const POST = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!me.isSuper) return onlySuper();
  const { username: raw, password } = await readBody(req);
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
  await audit({ type: "admin_creado", user: me.username, detail: username, headers: req.headers });
  await alertAdmin("creado", username, me.username);
  return Response.json({ admins: publicList(list) });
});

// Borrar un administrador (solo el súper admin). El súper admin (variables de entorno) nunca se puede borrar.
export const DELETE = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!me.isSuper) return onlySuper();
  const { username } = await readBody(req);
  if (username === process.env.ADMIN_USER) return Response.json({ error: "El súper admin no se puede eliminar" }, { status: 403 });
  if (username === me.username) return Response.json({ error: "No puedes eliminarte a ti mismo" }, { status: 400 });
  const all = await getAdmins();
  const list = all.filter((a) => a.username !== username);
  await saveAdmins(list);
  if (list.length < all.length) {
    await audit({ type: "admin_borrado", user: me.username, detail: username, headers: req.headers });
    await alertAdmin("eliminado", username, me.username);
    await countDeletes(me.username);
  }
  return Response.json({ admins: publicList(list) });
});
