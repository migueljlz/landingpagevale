// Correos de aviso por actividad rara, con Resend. Sin RESEND_API_KEY y ALERT_EMAIL no hace nada.
// Ninguna función lanza: un fallo al avisar no rompe la petición.
import { useRedis, redis } from "./store";
import { logError } from "./errors";

const HOUR = 3600;
const WINDOW = 600; // 10 minutos para contar borrados y errores
const LIMIT = 10;

const local = new Map(); // en local, claves y contadores en memoria: key → { value, until }
let warned = false;

function ready() {
  if (process.env.RESEND_API_KEY && process.env.ALERT_EMAIL) return true;
  if (!warned) console.warn("Avisos por correo desactivados: faltan RESEND_API_KEY o ALERT_EMAIL");
  warned = true;
  return false;
}

async function send(subject, text) {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.ALERT_FROM || "onboarding@resend.dev",
        to: [process.env.ALERT_EMAIL],
        subject: `⚠️ ${subject}`,
        text: `${text}\n\n${new Date().toISOString()}\nRevisa la pestaña Actividad en /admin.`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`Resend respondió ${r.status}`);
    return true;
  } catch (e) {
    logError("correo de aviso", e);
    return false;
  }
}

const alive = (key) => {
  const v = local.get(key);
  return v && v.until > Date.now() ? v : null;
};

// Manda el correo como mucho una vez cada `ttl` segundos por clave
async function sendOnce(key, ttl, subject, text) {
  const k = `mf:alert:${key}`;
  if (useRedis) {
    if (!(await (await redis()).set(k, 1, { nx: true, ex: ttl }))) return;
  } else {
    if (alive(k)) return;
    local.set(k, { value: 1, until: Date.now() + ttl * 1000 });
  }
  if (await send(subject, text)) return;
  // No salió: se libera para volver a intentarlo
  if (useRedis) await (await redis()).del(k);
  else local.delete(k);
}

// Suma al contador de los últimos 10 minutos (la caducidad se fija junto con la primera suma)
async function bump(key, n) {
  const k = `mf:count:${key}`;
  if (useRedis) {
    const p = (await redis()).multi();
    p.set(k, 0, { ex: WINDOW, nx: true });
    p.incrby(k, n);
    return Number((await p.exec())[1]);
  }
  const v = alive(k) || { value: 0, until: Date.now() + WINDOW * 1000 };
  v.value += n;
  local.set(k, v);
  return v.value;
}

const guard = (fn) => async (...args) => {
  try {
    if (ready()) await fn(...args);
  } catch (e) {
    logError("aviso", e);
  }
};

export const alertBlocked = guard((country) =>
  sendOnce("bloqueo", HOUR, "Conexión bloqueada por intentos de login",
    `Una conexión falló demasiadas veces al entrar al admin y quedó bloqueada. País: ${country || "desconocido"}.`));

// El primer país conocido de cada usuario se apunta sin avisar
export const alertCountry = guard(async (user, country) => {
  if (!country) return;
  const k = `mf:countries:${user}`;
  let added, total;
  if (useRedis) {
    const p = (await redis()).multi();
    p.sadd(k, country);
    p.scard(k);
    [added, total] = (await p.exec()).map(Number);
  } else {
    const set = local.get(k)?.value || new Set();
    added = set.has(country) ? 0 : 1;
    total = set.add(country).size;
    local.set(k, { value: set, until: Infinity });
  }
  if (!added || total < 2) return;
  if (await send("Entrada al admin desde un país nuevo", `El usuario "${user}" entró desde ${country}.`)) return;
  if (useRedis) await (await redis()).srem(k, country);
  else local.get(k).value.delete(country);
});

export const alertAdmin = guard((action, username, by) =>
  send(`Administrador ${action}`, `"${by}" ${action === "creado" ? "creó" : "eliminó"} al administrador "${username}".`));

export const countDeletes = guard(async (user, n = 1) => {
  if ((await bump(`borrados:${user}`, n)) < LIMIT) return;
  await sendOnce(`borrados:${user}`, HOUR, "Muchos borrados seguidos", `El usuario "${user}" borró ${LIMIT} o más elementos en 10 minutos.`);
});

export const countError = guard(async () => {
  if ((await bump("errores", 1)) < LIMIT) return;
  await sendOnce("errores", HOUR, "Muchos errores en el sitio", `Hubo ${LIMIT} o más errores en 10 minutos.`);
});

export const alertCron = guard((name, detail) =>
  sendOnce(`cron:${name}`, HOUR, `Falló la tarea automática de ${name}`, detail));
