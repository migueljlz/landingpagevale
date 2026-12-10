import { checkCredentials, createSession, authConfigured } from "@/lib/auth";

export async function POST(req) {
  if (!authConfigured())
    return Response.json({ error: "Faltan ADMIN_USER, ADMIN_PASSWORD o SESSION_SECRET en las variables de entorno" }, { status: 500 });
  const { user, password } = await req.json().catch(() => ({}));
  const username = await checkCredentials(user || "", password || "");
  if (!username) {
    await new Promise((r) => setTimeout(r, 800)); // frena ataques de fuerza bruta
    return Response.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
  }
  await createSession(username);
  return Response.json({ ok: true });
}
