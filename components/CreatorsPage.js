import { getPublicCreators, getActiveSections, SITE_NAME } from "@/lib/publicData";
import Gallery from "./Gallery";

// Página de una plataforma (/patreon, /fanvue, /tiktok, /instagram): misma galería, con sus tarjetas
export default async function CreatorsPage({ platform }) {
  const [list, sections] = await Promise.all([getPublicCreators(platform), getActiveSections()]);
  return <Gallery profiles={list} siteName={SITE_NAME} platform={platform} sections={sections} />;
}

export function creatorsMetadata(label, path, what = "fotos y contenido exclusivo") {
  const desc = `Las chicas IA con ${label}: ${what}, todas en un solo lugar.`;
  return {
    title: `${label} · ${SITE_NAME}`,
    description: desc,
    openGraph: { title: `${label} · ${SITE_NAME}`, description: desc },
    alternates: { canonical: path },
  };
}
