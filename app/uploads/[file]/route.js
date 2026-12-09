import { readLocalUpload } from "@/lib/store";

const TYPES = { webp: "image/webp", jpg: "image/jpeg", png: "image/png", gif: "image/gif" };

// Sirve las imágenes subidas en modo local (en Vercel se usan URLs de Blob)
export async function GET(req, { params }) {
  const { file } = await params;
  try {
    const buf = await readLocalUpload(file);
    return new Response(buf, {
      headers: { "Content-Type": TYPES[file.split(".").pop()] || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
