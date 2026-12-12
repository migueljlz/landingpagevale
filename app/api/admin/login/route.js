import { checkCredentials, createSession, authConfigured, attemptKey } from "@/lib/auth";
import { countLoginAttempt, clearLoginAttempts, LOGIN_MAX } from "@/lib/store";

export async function POST(req) {
  if (!authConfigured())
    return Response.json({ error: "Faltan ADMIN_USER, ADMIN_PASSWORD o SESSION_SECRET en las variables de entorno" }, { status: 500 });

  // El intento se cuenta ANTES de revisar la contraseña: así tampoco sirve mandar muchos a la vez.
  // Si Redis no responde se deja pasar, para no dejar fuera al dueño del sitio.
  const key = attemptKey(req.headers);
  const { count, wait } = await countLoginAttempt(key).catch(() => ({ count: 1, wait: 0 }));
  if (count > LOGIN_MAX) {
    const min = Math.max(1, Math.ceil(wait / 60));
    return Response.json(
      { error: `Demasiados intentos. Espera ${min} ${min === 1 ? "minuto" : "minutos"} y vuelve a probar.` },
      { status: 429, headers: { "Retry-After": String(Math.max(1, wait)) } },
    );
  }

  const { user, password } = (await req.json().catch(() => null)) || {};
  const username = await checkCredentials(user || "", password || "");
  if (!username) {
    await new Promise((r) => setTimeout(r, 800)); // frena ataques de fuerza bruta
    const left = LOGIN_MAX - count;
    const hint = left === 0 ? " Era el último intento por ahora." : left <= 2 ? ` Te ${left === 1 ? "queda 1 intento" : `quedan ${left} intentos`}.` : "";
    return Response.json({ error: `Usuario o contraseña incorrectos.${hint}` }, { status: 401 });
  }
  await clearLoginAttempts(key).catch(() => {});
  await createSession(username);
  return Response.json({ ok: true });
}
