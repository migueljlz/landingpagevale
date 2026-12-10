// Reduce la imagen en el navegador (máx. 1200px, WebP) para subir rápido y no pasar el límite de Vercel
export async function compress(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.86));
  return new File([blob], "foto.webp", { type: "image/webp" });
}

// Sube una foto al almacenamiento del sitio y devuelve su URL
export async function uploadImage(file) {
  const fd = new FormData();
  fd.append("file", await compress(file).catch(() => file));
  const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "No se pudo subir la imagen");
  return j.url;
}
