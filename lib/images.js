// Utilidades de imagen del lado del servidor (sharp)
import { readLocalUpload } from "./store";

// Lee una imagen del perfil, esté en Blob (https) o en data/uploads (local)
export async function loadImage(src) {
  if (!src || src === "/placeholder.svg") return null;
  try {
    if (src.startsWith("/uploads/")) return await readLocalUpload(src.slice("/uploads/".length));
    if (src.startsWith("https://")) {
      const r = await fetch(src);
      return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    }
  } catch {}
  return null;
}

// Huella de la foto (dHash de 64 bits, en hex): fotos iguales o casi iguales dan huellas casi iguales
export async function photoHash(buf) {
  if (!buf) return null;
  try {
    const sharp = (await import("sharp")).default;
    const px = await sharp(buf).grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
    let hex = "";
    for (let row = 0; row < 8; row++) {
      let nib = 0;
      for (let col = 0; col < 8; col++) {
        nib = (nib << 1) | (px[row * 9 + col] > px[row * 9 + col + 1] ? 1 : 0);
        if (col % 4 === 3) { hex += nib.toString(16); nib = 0; }
      }
    }
    return hex;
  } catch {
    return null;
  }
}

// Imagen como data URI JPEG (para las imágenes de vista previa al compartir)
export async function jpegDataUri(src, width = 600) {
  const buf = await loadImage(src);
  if (!buf) return null;
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(buf).resize({ width, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}
