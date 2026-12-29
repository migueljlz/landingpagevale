import { checkCredentials, createSession, authConfigured, attemptKey, userKey, knownUser, captchaOn, verifyCaptcha } from "@/lib/auth";
import { countLoginAttempt, clearLoginAttempts, LOGIN_MAX, LOGIN_BLOCK } from "@/lib/store";
import { safe, readBody, logError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { alertBlocked, alertCountry } from "@/lib/alerts";

export const POST = safe(async (req) => {
  if (!authConfigured()) throw new Error("Faltan ADMIN_USER, ADMIN_PASSWORD o SESSION_SECRET en las variables de entorno");

  const { headers } = req;
  const withCaptcha = captchaOn();
  const max = withCaptcha ? LOGIN_BLOCK : LOGIN_MAX;
  const count = async (k) => countLoginAttempt(k).catch((e) => { logError("contador de login", e); return null; });

  // El intento se cuenta ANTES de revisar la contraseña: así tampoco sirve mandar muchos a la vez.
  // Si Redis no responde: con captcha se exige siempre; sin captcha se deja pasar, para no dejar fuera al dueño del sitio.
  const key = attemptKey(headers);
  const conn = await count(key);
  if (conn?.count > max) {
    if (conn.count === max + 1) await audit({ type: "login_bloqueado", user: "desconocido", headers });
    await alertBlocked(headers.get("x-vercel-ip-country"));
    const min = Math.max(1, Math.ceil(conn.wait / 60));
    return Response.json(
      { error: `Demasiados intentos. Espera ${min} ${min === 1 ? "minuto" : "minutos"} y vuelve a probar.` },
      { status: 429, headers: { "Retry-After": String(Math.max(1, conn.wait)) } },
    );
  }

  const body = await readBody(req);
  const user = typeof body.user === "string" ? body.user : "";
  const password = typeof body.password === "string" ? body.password : "";
  const fail = async (error, status, captcha) => {
    await audit({ type: "login_fallido", user: (await knownUser(user)) || "desconocido", headers });
    return Response.json({ error, captcha }, { status });
  };

  // Fallos contra un mismo usuario (exista o no): piden captcha, pero nunca bloquean la cuenta
  const uKey = withCaptcha && user.trim() ? userKey(user) : null;
  const byUser = uKey ? await count(uKey) : null;
  const unknown = !conn || (uKey && !byUser);
  if (withCaptcha && (unknown || conn.count > LOGIN_MAX || byUser?.count > LOGIN_MAX) && !(await verifyCaptcha(body.captcha)))
    return fail("Completa la verificación de que no eres un robot y vuelve a intentarlo.", 403, true);

  const username = await checkCredentials(user, password);
  if (!username) {
    await new Promise((r) => setTimeout(r, 800)); // frena ataques de fuerza bruta
    const left = conn ? max - conn.count : max;
    const hint = left === 0 ? " Era el último intento por ahora." : left <= 2 ? ` Te ${left === 1 ? "queda 1 intento" : `quedan ${left} intentos`}.` : "";
    const next = withCaptcha && (unknown || conn.count >= LOGIN_MAX || byUser?.count >= LOGIN_MAX);
    return fail(`Usuario o contraseña incorrectos.${hint}`, 401, next || undefined);
  }
  for (const k of [key, uKey].filter(Boolean)) await clearLoginAttempts(k).catch((e) => logError("contador de login", e));
  await createSession(username);
  await audit({ type: "login", user: username, headers });
  await alertCountry(username, headers.get("x-vercel-ip-country"));
  return Response.json({ ok: true });
});
