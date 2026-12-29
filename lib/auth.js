import crypto from "crypto";
import { cookies } from "next/headers";
import { getAdmins, saveAdmins } from "./store";
import { logError } from "./errors";

const COOKIE = "mf_admin";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 días
export const USERNAME_RE = /^[a-z0-9_]{3,32}$/;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET no configurado");
  return s;
}
const sign = (v) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/* ---------- Contraseñas de admins adicionales (scrypt + sal) ---------- */
export function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString("base64url");
  const hash = crypto.scryptSync(pass, salt, 64).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(pass, stored) {
  const [, salt, hash] = String(stored).split("$");
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pass, salt, 64);
  const real = Buffer.from(hash, "base64url");
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

// Quién intenta entrar, para limitar los intentos fallidos. La IP no se guarda: solo una huella que caduca sola.
// En IPv6 se usa la red (/64), porque una misma conexión puede cambiar de dirección dentro de ella.
export function attemptKey(headers) {
  const ip = (headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0] || "local").trim();
  const net = ip.includes(":") && !ip.includes(".") ? ip.split("::")[0].split(":").slice(0, 4).join(":") : ip;
  return sign(`login:${net}`).slice(0, 32);
}

// Huella del usuario tecleado (no se guarda en claro), para contar fallos vengan de donde vengan
export const userKey = (name) => `u:${sign(`user:${name.trim().toLowerCase()}`).slice(0, 32)}`;

// Nombre del admin si existe (para el registro de actividad), o null
export async function knownUser(name) {
  const u = name.trim().toLowerCase();
  if (u && u === process.env.ADMIN_USER?.toLowerCase()) return process.env.ADMIN_USER;
  return (await getAdmins().catch(() => [])).find((a) => a.username === u)?.username || null;
}

/* ---------- Captcha (Cloudflare Turnstile): activo solo con las dos claves ---------- */
export const captchaOn = () => Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);

export async function verifyCaptcha(token) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    return (await r.json()).success === true;
  } catch (e) {
    logError("captcha", e);
    return false;
  }
}

export function authConfigured() {
  const s = process.env.SESSION_SECRET;
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASSWORD && s && s.length >= 16);
}

// Devuelve el nombre de usuario si las credenciales son válidas, o null
export async function checkCredentials(user, pass) {
  const U = process.env.ADMIN_USER, P = process.env.ADMIN_PASSWORD;
  if (!U || !P) return null;
  if (safeEqual(user, U) & safeEqual(pass, P)) return U;
  const u = String(user).trim().toLowerCase();
  const list = await getAdmins();
  const admin = list.find((a) => a.username === u);
  if (admin && verifyPassword(pass, admin.passHash)) {
    admin.lastLogin = new Date().toISOString();
    await saveAdmins(list).catch((e) => logError("guardar último acceso", e));
    return u;
  }
  return null;
}

export async function createSession(username) {
  // username sin puntos (lo garantiza USERNAME_RE / la variable de entorno); el último segmento es la expiración
  const payload = `${username}.${Date.now() + MAX_AGE * 1000}`;
  const token = `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

// Usuario de la sesión actual: { username, isSuper } o null.
// Un admin borrado pierde el acceso al instante aunque su cookie siga viva.
export async function currentAdmin() {
  if (!authConfigured()) return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;
  const payload = Buffer.from(b64, "base64url").toString();
  if (!safeEqual(sig, sign(payload))) return null;
  const i = payload.lastIndexOf(".");
  const username = payload.slice(0, i);
  if (Number(payload.slice(i + 1)) <= Date.now()) return null;
  if (username === process.env.ADMIN_USER) return { username, isSuper: true };
  const admin = (await getAdmins()).find((a) => a.username === username);
  return admin ? { username, isSuper: false } : null;
}

export async function isAdmin() {
  return Boolean(await currentAdmin());
}
