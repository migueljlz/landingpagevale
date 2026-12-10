import { cache } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProfiles } from "@/lib/store";
import { getPublicProfiles, SITE_NAME } from "@/lib/publicData";
import { hiddenReason } from "@/lib/visibility";
import { duplicateGroups } from "@/lib/duplicates";
import { recentMedia } from "@/lib/tgPreview";
import { COUNTRIES, flag } from "@/lib/countries";
import { compact, freq, activeToday, fmtHeight, lastPostText } from "@/lib/format";
import { IconTelegram, IconUsers, IconTrend, IconEye, IconCake, IconRuler, IconStar, IconCrown } from "@/components/Icons";
import AgeGate from "@/components/AgeGate";

// Cada ficha se genera la primera vez que alguien la abre y se guarda 5 min (el admin la refresca al guardar)
export const revalidate = 300;
export async function generateStaticParams() {
  return [];
}

const load = cache(async (id) => {
  const all = await getPublicProfiles();
  return { p: all.find((x) => x.id === id), all };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { p } = await load(id);
  if (!p) return { title: SITE_NAME };
  const desc = p.bio?.slice(0, 160) || `Canal de Telegram de ${p.name}${p.members ? ` · ${p.members} suscriptores` : ""}`;
  return {
    title: `${p.name} · ${SITE_NAME}`,
    description: desc,
    openGraph: { title: `${p.name} · ${SITE_NAME}`, description: desc, type: "profile" },
    twitter: { card: "summary_large_image", title: p.name, description: desc },
  };
}

export default async function ProfilePage({ params }) {
  const { id } = await params;
  const { p, all } = await load(id);
  if (!p) {
    // Si es un canal duplicado, lleva al canal de la misma chica que sí se muestra
    const profiles = await getProfiles();
    const group = duplicateGroups(profiles.filter((x) => !hiddenReason(x))).find((g) => g.others.some((o) => o.id === id));
    if (group) redirect(`/chica/${group.keep.id}`);
    notFound();
  }

  const media = await recentMedia(p.username);
  const more = all
    .filter((x) => x.id !== p.id)
    .map((x) => ({ x, s: (x.country && x.country === p.country ? 2 : 0) + (x.tags || []).filter((t) => p.tags?.includes(t)).length }))
    .sort((a, b) => b.s - a.s || (b.x.membersCount || 0) - (a.x.membersCount || 0))
    .slice(0, 8)
    .map(({ x }) => x);
  const go = `/go/${p.id}`;

  return (
    <div className="profile-page">
      <header className="pp-top">
        <Link href="/" className="pp-back">← Galería</Link>
        <Link href="/" className="pp-logo">{SITE_NAME}</Link>
      </header>

      <section className="pp-hero">
        <div className="pp-photo">
          <img src={p.cover || p.image} alt={p.name} />
          <div className="badges pp-badges">
            {activeToday(p) && <span className="badge today">● Activa hoy</span>}
            {p.access === "vip" && <span className="badge vip"><IconCrown width={13} height={13} /> VIP</span>}
          </div>
        </div>

        <div className="pp-info">
          <h1>
            {p.cover && <img className="pp-avatar" src={p.image} alt="" />}
            <span>{p.name}</span>
            {p.featured && <IconStar className="star" width={22} height={22} />}
          </h1>
          {p.country && <p className="pp-country">{flag(p.country)} {COUNTRIES[p.country] || p.country}</p>}
          {p.bio && <p className="pp-bio">{p.bio}</p>}

          <div className="pp-stats">
            {p.membersCount > 0 && <div><IconUsers /><b>{compact(p.membersCount)}</b><span>suscriptores</span></div>}
            {p.postsPerDay > 0 && <div><IconTrend /><b>{freq(p.postsPerDay)}</b><span>publica</span></div>}
            {p.avgViews > 0 && <div><IconEye /><b>{compact(p.avgViews)}</b><span>vistas por post</span></div>}
            {p.lastPostAt && <div><span className="pp-dot" /><b>{lastPostText(p.lastPostAt)}</b><span>último post</span></div>}
            {p.age && <div><IconCake /><b>{p.age}</b><span>años</span></div>}
            {p.heightCm && <div><IconRuler /><b>{fmtHeight(p.heightCm)}</b><span>altura</span></div>}
          </div>
          {p.tags?.length > 0 && <div className="tags pp-tags">{p.tags.map((t) => <span key={t}>#{t}</span>)}</div>}

          <a className="tg-btn pp-cta" href={go} target="_blank" rel="noopener noreferrer">
            <IconTelegram width={22} height={22} /> Unirme a su canal de Telegram
          </a>
          <p className="pp-note">{p.access === "vip" ? "Canal VIP" : "Gratis"} · se abre en la app de Telegram</p>
        </div>
      </section>

      {media.length > 0 && (
        <section className="pp-section">
          <h2>Lo último en su canal</h2>
          <div className="pp-media">
            {media.map((m) => (
              <a key={m.url} href={`${go}?post=${m.url.split("/").pop()}`} target="_blank" rel="noopener noreferrer"
                className={`pp-m ${m.sensitive ? "sensitive" : ""}`}>
                <img src={m.img} alt="" loading="lazy" referrerPolicy="no-referrer" />
                {m.video && !m.sensitive && <span className="pp-play">▶</span>}
                {m.sensitive && <span className="pp-lock">🔞<small>Ver en Telegram</small></span>}
              </a>
            ))}
          </div>
          <a className="pp-more-link" href={go} target="_blank" rel="noopener noreferrer">Ver todo en Telegram →</a>
        </section>
      )}

      {more.length > 0 && (
        <section className="pp-section">
          <h2>También te pueden gustar</h2>
          <div className="pp-more">
            {more.map((x) => (
              <Link key={x.id} href={`/chica/${x.id}`} className="pp-mini">
                <img src={x.cover || x.image} alt={x.name} loading="lazy" />
                <span>{x.country && flag(x.country)} {x.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <a className="tg-btn pp-sticky" href={go} target="_blank" rel="noopener noreferrer">
        <IconTelegram width={20} height={20} /> Unirme a {p.name.length > 18 ? "su canal" : p.name}
      </a>
      <AgeGate siteName={SITE_NAME} />
    </div>
  );
}
