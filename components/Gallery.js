"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRIES, flag } from "@/lib/countries";
import {
  IconGallery, IconTrend, IconStar, IconSpark, IconSearch, IconEye, IconUsers,
  IconCrown, IconDice, IconTelegram, IconPatreon, IconFanvue, IconTiktok, IconInstagram, IconX,
} from "./Icons";
import AgeGate from "./AgeGate";
import Photo from "./Photo";
import { useRise } from "./motion";
import { compact, freq, activeToday } from "@/lib/format";
import { norm } from "@/lib/text";

const WEEK = 7 * 24 * 3600 * 1000;
const isNew = (p) => Date.now() - new Date(p.createdAt).getTime() < WEEK;

const VIEWS = [
  { id: "all", label: "Galería", Icon: IconGallery },
  { id: "featured", label: "Destacadas", Icon: IconStar },
  { id: "new", label: "Nuevas", Icon: IconSpark },
];

// Órdenes disponibles para cualquier visitante
const SORTS = [
  { id: "members", label: "Más seguidores", short: "Seguidores", key: (p) => p.membersCount || 0 },
  { id: "active", label: "Más activas", short: "Activas", key: (p) => p.postsPerDay || 0 },
  { id: "views", label: "Más vistas", short: "Vistas", key: (p) => p.avgViews || 0 },
  { id: "trending", label: "Tendencia aquí", short: "Tendencia", key: (p) => p.clicks || 0 },
];
// Secciones del menú: Telegram (portada) y las plataformas de creadoras
const SECTIONS = {
  telegram: { label: "Telegram", path: "/", Icon: IconTelegram },
  patreon: { label: "Patreon", path: "/patreon", Icon: IconPatreon, btn: "pt-btn" },
  fanvue: { label: "Fanvue", path: "/fanvue", Icon: IconFanvue, btn: "fv-btn" },
  tiktok: { label: "TikTok", path: "/tiktok", Icon: IconTiktok, btn: "tk-btn" },
  instagram: { label: "Instagram", path: "/instagram", Icon: IconInstagram, btn: "ig-btn" },
};

// En las demás plataformas no hay seguidores: por defecto van las que más clics han tenido desde siempre y,
// si empatan, las que tienen más publicaciones (Patreon) o "me gusta" (Fanvue)
const SORTS_CREATORS = [
  { id: "members", label: "Más populares", short: "Populares", key: (p) => p.totalClicks || 0, tie: (p) => p.posts || p.likes || 0 },
  { id: "trending", label: "Tendencia aquí", short: "Tendencia", key: (p) => p.clicks || 0 },
];
// Solo Patreon dice cuántas publicaciones tiene cada una
const SORTS_PATREON = [...SORTS_CREATORS, { id: "posts", label: "Publican más", short: "Publican más", key: (p) => p.posts || 0 }];
const PAGE = 24;

// Los filtros se guardan en la dirección (?vista=new&orden=active…): se pueden compartir y "atrás" los conserva
const PARAMS = { view: ["vista", "all"], q: ["q", ""], sort: ["orden", "members"] };

export default function Gallery({ profiles, folders = [], siteName, platform = "telegram", sections = [], daily = null }) {
  const isCreators = platform !== "telegram";
  const sorts = platform === "patreon" ? SORTS_PATREON : isCreators ? SORTS_CREATORS : SORTS;
  const menu = ["telegram", ...sections.filter((s) => SECTIONS[s])];
  if (!menu.includes(platform)) menu.push(platform);
  const [view, setView] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("members");
  const [limit, setLimit] = useState(PAGE);
  const [ready, setReady] = useState(false);
  const sentinel = useRef(null);
  // En celular, la sección actual queda a la vista en la fila de secciones
  const sectionsNav = useRef(null);
  useEffect(() => {
    const nav = sectionsNav.current, on = nav?.querySelector(".on");
    if (on) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
  }, []);

  // Lee los filtros de la dirección al abrir la página
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    const get = (k) => u.get(PARAMS[k][0]) || "";
    if (VIEWS.some((v) => v.id === get("view"))) setView(get("view"));
    setQ(get("q"));
    if (sorts.some((x) => x.id === get("sort"))) setSort(get("sort"));
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // …y la actualiza al cambiarlos (sin llenar el historial)
  useEffect(() => {
    if (!ready) return;
    const u = new URLSearchParams();
    const vals = { view, q: q.trim(), sort };
    for (const [k, [name, def]] of Object.entries(PARAMS)) if (vals[k] && vals[k] !== def) u.set(name, vals[k]);
    const next = `${window.location.pathname}${u.size ? `?${u}` : ""}`;
    if (next !== window.location.pathname + window.location.search) window.history.replaceState(null, "", next);
  }, [ready, view, q, sort]);

  const list = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean); // sin acentos y en cualquier orden
    let l = profiles.filter((p) => {
      if (view === "featured" && !p.featured) return false;
      if (view === "new" && !isNew(p)) return false;
      if (terms.length) {
        const hay = norm([p.name, p.bio, COUNTRIES[p.country], ...(p.tags || [])].join(" "));
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    const s = sorts.find((x) => x.id === sort) || sorts[0];
    // Con el orden por defecto las destacadas van primero; con los demás manda el criterio elegido
    l = [...l].sort((a, b) =>
      (sort === "members" ? (b.featured ? 1 : 0) - (a.featured ? 1 : 0) : 0) || s.key(b) - s.key(a) || (s.tie ? s.tie(b) - s.tie(a) : 0));
    return l;
  }, [profiles, view, q, sort, sorts]);

  // Carga gradual: muestra 24 y añade más al llegar al final (rápido en celular)
  useEffect(() => setLimit(PAGE), [view, q, sort]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setLimit((n) => n + PAGE), { rootMargin: "800px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, limit]);
  useRise(".grid > .card", [list, limit]);


  const [brand, heart] = siteName.includes("❤️") ? [siteName.replace("❤️", "").trim(), true] : [siteName, false];
  const current = VIEWS.find((v) => v.id === view);
  const platLabel = SECTIONS[platform]?.label;
  const title = isCreators ? (view === "all" ? platLabel : `${current.label} en ${platLabel}`) : current.label;
  const showJoin = folders.length > 0 && view === "all" && !q;
  const byId = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const star = view === "all" && !q && daily ? byId.get(daily.star) : null;
  const suggestions = list.length ? [] : [...profiles].sort((a, b) => sorts[0].key(b) - sorts[0].key(a)).slice(0, 6);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-mark">❤</span>
          <span>{brand}{heart && <span className="logo-heart"> ❤️</span>}</span>
        </div>
        <p className="menu-label">— Menú</p>
        <nav>
          {VIEWS.map(({ id, label, Icon }) => (
            <button key={id} className={`nav-item ${view === id ? "active" : ""}`} onClick={() => setView(id)}>
              <Icon /> {label}
            </button>
          ))}
        </nav>
        {menu.length > 1 && (
          <>
            <p className="menu-label">— Secciones</p>
            <nav>
              {menu.map((k) => {
                const { label, path, Icon } = SECTIONS[k];
                return <a key={k} href={path} className={`nav-item small ${platform === k ? "active" : ""}`}><Icon /> {label}</a>;
              })}
            </nav>
          </>
        )}
        <a className="surprise" href="/descubre"><IconDice /> Sorpréndeme</a>
        <p className="side-foot">Instala Telegram para una experiencia mejor</p>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="mobile-logo">
            <span>{brand}{heart && " ❤️"}</span>
            <a className="m-surprise" href="/descubre"><IconDice width={16} height={16} /> Sorpréndeme</a>
          </div>
          <label className="search">
            <IconSearch />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o descripción…" />
            {q && <button className="clear" onClick={() => setQ("")} aria-label="Borrar"><IconX /></button>}
          </label>
        </header>

        {/* En celular las secciones van aquí arriba (en computadora están en el menú lateral) */}
        {menu.length > 1 && (
          <nav className="sorts m-sections" ref={sectionsNav} aria-label="Secciones">
            {menu.map((k) => {
              const { label, path, Icon } = SECTIONS[k];
              return <a key={k} href={path} className={`sort ${platform === k ? "on" : ""}`} aria-current={platform === k ? "page" : undefined}><Icon width={16} height={16} /> {label}</a>;
            })}
          </nav>
        )}

        {star && (
          <section className="daily" aria-label={daily.title}>
            <h2>{daily.title}</h2>
            <div className="strip">
              <Mini p={star} star />
              {daily.ids.map((id) => byId.get(id)).filter(Boolean).map((p) => <Mini key={p.id} p={p} />)}
            </div>
          </section>
        )}

        <div className="sorts" role="tablist" aria-label="Ordenar">
          <span className="sorts-label">Ordenar:</span>
          {sorts.map((x) => (
            <button key={x.id} className={`sort ${sort === x.id ? "on" : ""}`} onClick={() => setSort(x.id)}>
              <span className="long">{x.label}</span><span className="short">{x.short}</span>
            </button>
          ))}
        </div>

        <div className="section-head">
          <h1>{title}</h1>
          <span>{list.length} {list.length === 1 ? "chica" : "chicas"}</span>
        </div>

        {list.length === 0 ? (
          <>
            <div className="empty">
              <p>{q.trim() ? <>No encontramos chicas con «{q.trim()}»{view !== "all" && ` en ${current.label}`}.</> : "Todavía no hay chicas en esta sección."}</p>
              <div className="empty-actions">
                {q.trim() && <button className="btn-primary" onClick={() => setQ("")}>Borrar búsqueda</button>}
                {view !== "all" && <button className={q.trim() ? "btn-ghost" : "btn-primary"} onClick={() => setView("all")}>{q.trim() ? "Buscar en todas" : "Ver todas"}</button>}
                <a className="btn-ghost" href="/descubre"><IconDice width={18} height={18} /> Sorpréndeme</a>
              </div>
            </div>
            {suggestions.length > 0 && (
              <section className="daily">
                <h2>Quizá te gusten</h2>
                <div className="strip">{suggestions.map((p) => <Mini key={p.id} p={p} platform={platform} />)}</div>
              </section>
            )}
          </>
        ) : (
          <div className="grid">
            {showJoin && <JoinCard folders={folders} total={profiles.length} />}
            {list.slice(0, limit).map((p, i) => (
              isCreators
                ? <CreatorCard key={p.id} p={p} sort={sort} platform={platform} eager={i < 4} rank={sort !== "members" ? i + 1 : 0} />
                : <Card key={p.id} p={p} sort={sort} eager={i < 4} rank={sort !== "members" ? i + 1 : 0} />
            ))}
          </div>
        )}
        {limit < list.length && <div ref={sentinel} className="sentinel">Cargando más…</div>}
      </main>

      <nav className="bottom-nav">
        {VIEWS.map(({ id, label, Icon }) => (
          <button key={id} className={view === id ? "active" : ""} onClick={() => { setView(id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <Icon /><span>{label}</span>
          </button>
        ))}
      </nav>

      <AgeGate siteName={siteName} />
    </div>
  );
}

// Tarjeta pequeña de las filas que se deslizan
function Mini({ p, star, platform = "telegram" }) {
  const link = platform === "telegram" ? { href: `/chica/${p.id}` } : { href: `/go/${p.id}`, target: "_blank", rel: "noopener noreferrer" };
  return (
    <a className={`mini ${star ? "star-day" : ""}`} data-chica={platform === "telegram" ? p.id : undefined} {...link}>
      <Photo src={p.cover || p.image} alt="" />
      {star ? <em><IconCrown width={13} height={13} /> Chica del día</em> : activeToday(p) && <i title="Activa hoy" />}
      <span>{p.name}</span>
    </a>
  );
}

// Un solo dato por tarjeta: los seguidores o, si se ordenó por otra cosa, ese dato
function CardStat({ p, sort }) {
  if (sort === "active" && p.postsPerDay > 0) return <span className="card-stat" title="Frecuencia de posts"><IconTrend width={13} height={13} /> {freq(p.postsPerDay)}</span>;
  if (sort === "views" && p.avgViews > 0) return <span className="card-stat" title="Vistas promedio por post"><IconEye width={13} height={13} /> {compact(p.avgViews)}</span>;
  if (p.membersCount > 0) return <span className="card-stat" title="Seguidores"><IconUsers width={13} height={13} /> {compact(p.membersCount)}</span>;
  return null;
}

function Card({ p, rank, eager, sort }) {
  return (
    <div className={`card ${p.featured ? "featured" : ""} ${p.cover ? "has-cover" : ""}`} data-chica={p.id}>
      {/* Toda la tarjeta abre la ficha; el botón azul va directo a Telegram */}
      <a className="card-link" href={`/chica/${p.id}`} aria-label={`Ver perfil de ${p.name}`} />
      {/* Foto adicional (si existe) como principal; al pasar el mouse se ve la foto de Telegram */}
      <Photo src={p.cover || p.image} alt={p.name} loading={eager ? "eager" : "lazy"} />
      {p.cover && <Photo className="alt-img" src={p.image} loading="lazy" />}
      <div className="card-top">
        <div className="badges">
          {p.country && <span className="flag" title={COUNTRIES[p.country]}>{flag(p.country)}</span>}
          {rank > 0 && rank <= 3 && <span className="badge hot">🔥 #{rank}</span>}
          {isNew(p) && <span className="badge new">NUEVA</span>}
          {activeToday(p) && <span className="badge today">● Activa hoy</span>}
        </div>
        <CardStat p={p} sort={sort} />
      </div>

      <div className="info">
        <h3>{p.cover && <Photo className="avatar" src={p.image} w={96} />}<span>{p.name}</span> {p.featured && <IconStar className="star" width={16} height={16} />}</h3>
        {p.bio && <p className="bio">{p.bio}</p>}
        {p.tags?.length > 0 && <div className="tags">{p.tags.slice(0, 4).map((t) => <span key={t}>#{t}</span>)}</div>}
        <a className="tg-btn" href={`/go/${p.id}`} target="_blank" rel="noopener noreferrer"><IconTelegram width={18} height={18} /> <span className="long">Ver canal de Telegram</span><span className="short">Ver canal</span></a>
      </div>
    </div>
  );
}

function CreatorCard({ p, sort, rank, platform, eager }) {
  const go = `/go/${p.id}`;
  const { label, Icon, btn } = SECTIONS[platform];
  return (
    <div className={`card ${platform} ${p.featured ? "featured" : ""}`}>
      <a className="card-link" href={go} target="_blank" rel="noopener noreferrer" aria-label={`Ver el ${label} de ${p.name}`} />
      <Photo src={p.image} alt={p.name} loading={eager ? "eager" : "lazy"} />
      <div className="card-top">
        <div className="badges">
          {p.country && <span className="flag" title={COUNTRIES[p.country]}>{flag(p.country)}</span>}
          {rank > 0 && rank <= 3 && <span className="badge hot">🔥 #{rank}</span>}
          {isNew(p) && <span className="badge new">NUEVA</span>}
        </div>
        {sort === "posts" && p.posts > 0 && <span className="card-stat" title="Publicaciones"><IconGallery width={13} height={13} /> {compact(p.posts)}</span>}
      </div>
      <div className="info">
        <h3><span>{p.name}</span> {p.featured && <IconStar className="star" width={16} height={16} />}</h3>
        {(p.tagline || p.bio) && <p className="bio">{p.tagline || p.bio}</p>}
        {p.tags?.length > 0 && <div className="tags">{p.tags.slice(0, 4).map((t) => <span key={t}>#{t}</span>)}</div>}
        <a className={`tg-btn ${btn}`} href={go} target="_blank" rel="noopener noreferrer"><Icon width={18} height={18} /> <span className="long">Ver su {label}</span><span className="short">{label}</span></a>
      </div>
    </div>
  );
}

function JoinCard({ folders, total }) {
  return (
    <div className="card join-card">
      <div className="join-inner">
        <div className="join-hearts">💞</div>
        <h3>¿Las quieres a todas?</h3>
        <p>Únete de un solo toque a una carpeta de Telegram con todos sus canales. Elige la que prefieras 👇</p>
        <div className="join-list">
          {folders.map((f) => (
            <a key={f.link} href={f.slug ? `/go/f_${f.slug}` : f.link} target="_blank" rel="noopener noreferrer" className="join-btn">
              <IconTelegram width={18} height={18} />
              <span>
                <b>{f.title}</b>
                <small>{f.total} canales</small>
              </span>
              <em>Unirme →</em>
            </a>
          ))}
        </div>
        <p className="join-foot">{total} chicas en la galería · se actualiza sola</p>
      </div>
    </div>
  );
}
