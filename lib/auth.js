import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE = "mf_admin";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 días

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

export function checkCredentials(user, pass) {
  const U = process.env.ADMIN_USER, P = process.env.ADMIN_PASSWORD;
  if (!U || !P) return false;
  return safeEqual(user, U) & safeEqual(pass, P) ? true : false;
}

export async function createSession() {
  const payload = `${process.env.ADMIN_USER}.${Date.now() + MAX_AGE * 1000}`;
  const token = `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export function authConfigured() {
  const s = process.env.SESSION_SECRET;
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASSWORD && s && s.length >= 16);
}

export async function isAdmin() {
  if (!authConfigured()) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return false;
  const payload = Buffer.from(b64, "base64url").toString();
  if (!safeEqual(sig, sign(payload))) return false;
  const exp = Number(payload.split(".").pop());
  return exp > Date.now();
}
