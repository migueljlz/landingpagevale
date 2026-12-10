import { ImageResponse } from "next/og";
import { getPublicProfiles, SITE_NAME } from "@/lib/publicData";
import { jpegDataUri } from "@/lib/images";
import { compact, freq } from "@/lib/format";

// Imagen que aparece al compartir el link de una chica
export const alt = "Perfil";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }) {
  const { id } = await params;
  const p = (await getPublicProfiles().catch(() => [])).find((x) => x.id === id);
  const photo = p ? await jpegDataUri(p.cover || p.image, 700) : null;
  const stats = p
    ? [p.membersCount > 0 && `${compact(p.membersCount)} suscriptores`, p.postsPerDay > 0 && `publica ${freq(p.postsPerDay)}`, p.avgViews > 0 && `${compact(p.avgViews)} vistas/post`].filter(Boolean)
    : [];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg, #0d1424 0%, #070b16 60%, #2a0f22 100%)", color: "#fff" }}>
        {photo && <img src={photo} width={472} height={630} style={{ width: 472, height: 630, objectFit: "cover" }} />}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 60px" }}>
          <div style={{ fontSize: 30, color: "#ff8fb4", display: "flex" }}>{SITE_NAME}</div>
          <div style={{ fontSize: 70, fontWeight: 800, lineHeight: 1.05, marginTop: 12, display: "flex" }}>{p?.name || "Perfil"}</div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 26, gap: 12 }}>
            {stats.map((s) => (
              <div key={s} style={{ fontSize: 32, color: "#c9d1e6", display: "flex" }}>• {s}</div>
            ))}
          </div>
          <div style={{ marginTop: 40, display: "flex", alignSelf: "flex-start", padding: "16px 34px", borderRadius: 20, background: "#2aabee", fontSize: 32, fontWeight: 700 }}>
            Ver su canal de Telegram
          </div>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji" },
  );
}
