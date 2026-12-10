"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRIES, flag } from "@/lib/countries";
import {
  IconGallery, IconTrend, IconStar, IconSpark, IconSearch, IconEye, IconUsers,
  IconCake, IconRuler, IconImages, IconDice, IconTelegram, IconPatreon, IconFanvue, IconX,
} from "./Icons";
import AgeGate from "./AgeGate";
import { compact, freq, activeToday, fmtHeight } from "@/lib/format";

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
};

// En Patreon/Fanvue no hay seguidores ni actividad: se ordena por destacadas (orden del admin) o por clics
const SORTS_CREATORS = [
  { id: "members", label: "Recomendadas", short: "Recomendadas", key: () => 0 },
  { id: "trending", label: "Tendencia aquí", short: "Tendencia", key: (p) => p.clicks || 0 },
];
const PAGE = 24;

// Los filtros se guardan en la dirección (?vista=new&tag=latina…): se pueden compartir y "atrás" los conserva
const PARAMS = { view: ["vista", "all"], q: ["q", ""], tag: ["tag", ""], country: ["pais", ""], sort: ["orden", "members"] };

export default function Gallery({ profiles, folders = [], siteName, platform = "telegram", sections = [] }) {
  const isCreators = platform !== "telegram";
  const sorts = isCreators ? SORTS_CREATORS : SORTS;
  const menu = ["telegram", ...sections.filter((s) => SECTIONS[s])];
  if (!menu.includes(platform)) menu.push(platform);
  const [view, setView] = useState("all");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState("members");
  const [limit, setLimit] = useState(PAGE);
  const [ready, setReady] = useState(false);
  const sentinel = useRef(null);

  // Lee los filtros de la dirección al abrir la página
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    const get = (k) => u.get(PARAMS[k][0]) || "";
    if (VIEWS.some((v) => v.id === get("view"))) setView(get("view"));
    setQ(get("q"));
    setTag(get("tag"));
    setCountry(get("country").toUpperCase());
    if (sorts.some((x) => x.id === get("sort"))) setSort(get("sort"));
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // …y la actualiza al cambiarlos (sin llenar el historial)
  useEffect(() => {
    if (!ready) return;
    const u = new URLSearchParams();
    const vals = { view, q: q.trim(), tag, country, sort };
    for (const [k, [name, def]] of Object.entries(PARAMS)) if (vals[k] && vals[k] !== def) u.set(name, vals[k]);
    const next = `${window.location.pathname}${u.size ? `?${u}` : ""}`;
    if (next !== window.location.pathname + window.location.search) window.history.replaceState(null, "", next);
  }, [ready, view, q, tag, country, sort]);

  const topTags = useMemo(() => {
    const count = {};
    profiles.forEach((p) => (p.tags || []).forEach((t) => (count[t] = (count[t] || 0) + 1)));
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t]) => t);
  }, [profiles]);

  const countries = useMemo(() => [...new Set(profiles.map((p) => p.country).filter(Boolean))], [profiles]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    let l = profiles.filter((p) => {
      if (view === "featured" && !p.featured) return false;
      if (view === "new" && !isNew(p)) return false;
      if (tag && !(p.tags || []).includes(tag)) return false;
      if (country && p.country !== country) return false;
      if (term) {
        const hay = [p.name, p.bio, COUNTRIES[p.country], ...(p.tags || [])].join(" ").toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    const s = sorts.find((x) => x.id === sort) || sorts[0];
    // Con el orden por defecto las destacadas van primero; con los demás manda el criterio elegido
    l = [...l].sort((a, b) =>
      (sort === "members" ? (b.featured ? 1 : 0) - (a.featured ? 1 : 0) : 0) || s.key(b) - s.key(a));
    return l;
  }, [profiles, view, q, tag, country, sort, sorts]);

  // Carga gradual: muestra 24 y añade más al llegar al final (rápido en celular)
  useEffect(() => setLimit(PAGE), [view, q, tag, country, sort]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setLimit((n) => n + PAGE), { rootMargin: "800px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, limit]);

  const surprise = () => {
    if (!profiles.length) return;
    const p = profiles[Math.floor(Math.random() * profiles.length)];
    if (isCreators) window.open(`/go/${p.id}`, "_blank", "noopener");
    else window.location.href = `/chica/${p.id}`;
  };

  const [brand, heart] = siteName.includes("❤️") ? [siteName.replace("❤️", "").trim(), true] : [siteName, false];
  const current = VIEWS.find((v) => v.id === view);
  const platLabel = SECTIONS[platform]?.label;
  const title = isCreators ? (view === "all" ? platLabel : `${current.label} en ${platLabel}`) : current.label;
  const showJoin = folders.length > 0 && view === "all" && !q && !tag && !country;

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
        <button className="surprise" onClick={surprise}><IconDice /> Sorpréndeme</button>
        <p className="side-foot">Instala Telegram para una experiencia mejor</p>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="mobile-logo">{brand}{heart && " ❤️"}</div>
          <label className="search">
            <IconSearch />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, estilo, país…" />
            {q && <button className="clear" onClick={() => setQ("")} aria-label="Borrar"><IconX /></button>}
          </label>
          {countries.length > 0 && (
            <select className="country" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">🌎 Todos los países</option>
              {countries.map((c) => <option key={c} value={c}>{flag(c)} {COUNTRIES[c] || c}</option>)}
            </select>
          )}
        </header>

        <div className="sorts" role="tablist" aria-label="Ordenar">
          <span className="sorts-label">Ordenar:</span>
          {sorts.map((x) => (
            <button key={x.id} className={`sort ${sort === x.id ? "on" : ""}`} onClick={() => setSort(x.id)}>
              <span className="long">{x.label}</span><span className="short">{x.short}</span>
            </button>
          ))}
        </div>

        {topTags.length > 0 && (
          <div className="chips">
            <button className={`chip ${!tag ? "on" : ""}`} onClick={() => setTag("")}>Todo</button>
            {topTags.map((t) => (
              <button key={t} className={`chip ${tag === t ? "on" : ""}`} onClick={() => setTag(tag === t ? "" : t)}>#{t}</button>
            ))}
          </div>
        )}

        <div className="section-head">
          <h1>{title}</h1>
          <span>{list.length} {list.length === 1 ? "chica" : "chicas"}</span>
        </div>

        {list.length === 0 ? (
          <div className="empty">
            No hay resultados con esos filtros.
          </div>
        ) : (
          <div className="grid">
            {showJoin && <JoinCard folders={folders} total={profiles.length} />}
            {list.slice(0, limit).map((p, i) => (
              isCreators
                ? <CreatorCard key={p.id} p={p} platform={platform} rank={sort !== "members" ? i + 1 : 0} />
                : <Card key={p.id} p={p} rank={sort !== "members" ? i + 1 : 0} />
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
        {menu.filter((k) => k !== platform).map((k) => {
          const { label, path, Icon } = SECTIONS[k];
          return <a key={k} href={path}><Icon /><span>{label}</span></a>;
        })}
      </nav>

      <AgeGate siteName={siteName} />
    </div>
  );
}

function Card({ p, rank }) {
  return (
    <div className={`card ${p.featured ? "featured" : ""} ${p.cover ? "has-cover" : ""}`}>
      {/* Toda la tarjeta abre la ficha; el botón azul va directo a Telegram */}
      <a className="card-link" href={`/chica/${p.id}`} aria-label={`Ver perfil de ${p.name}`} />
      {/* Foto adicional (si existe) como principal; al pasar el mouse se ve la foto de Telegram */}
      <img src={p.cover || p.image} alt={p.name} loading="lazy" />
      {p.cover && <img className="alt-img" src={p.image} alt="" loading="lazy" />}
      <div className="card-top">
        <div className="badges">
          {p.country && <span className="flag" title={COUNTRIES[p.country]}>{flag(p.country)}</span>}
          {rank > 0 && rank <= 3 && <span className="badge hot">🔥 #{rank}</span>}
          {isNew(p) && <span className="badge new">NUEVA</span>}
          {activeToday(p) && <span className="badge today">● Activa hoy</span>}
        </div>
      </div>

      <div className="info">
        <h3>{p.cover && <img className="avatar" src={p.image} alt="" />}{p.name} {p.featured && <IconStar className="star" width={16} height={16} />}</h3>
        {p.bio && <p className="bio">{p.bio}</p>}
        <div className="stats">
          {p.age && <span><IconCake width={15} height={15} /> {p.age}</span>}
          {p.heightCm && <span><IconRuler width={15} height={15} /> {fmtHeight(p.heightCm)}</span>}
          {p.members && <span><IconUsers width={15} height={15} /> {p.members}</span>}
          {p.photos > 0 && <span><IconImages width={15} height={15} /> {p.photos}</span>}
          {p.postsPerDay > 0 && <span title="Frecuencia de posts"><IconTrend width={15} height={15} /> {freq(p.postsPerDay)}</span>}
          {p.avgViews > 0 && <span title="Vistas promedio por post"><IconEye width={15} height={15} /> {compact(p.avgViews)}</span>}
        </div>
        {p.tags?.length > 0 && <div className="tags">{p.tags.slice(0, 4).map((t) => <span key={t}>#{t}</span>)}</div>}
        <a className="tg-btn" href={`/go/${p.id}`} target="_blank" rel="noopener noreferrer"><IconTelegram width={18} height={18} /> <span className="long">Ver canal de Telegram</span><span className="short">Ver canal</span></a>
      </div>
    </div>
  );
}

function CreatorCard({ p, rank, platform }) {
  const go = `/go/${p.id}`;
  const { label, Icon, btn } = SECTIONS[platform];
  return (
    <div className={`card ${platform} ${p.featured ? "featured" : ""}`}>
      <a className="card-link" href={go} target="_blank" rel="noopener noreferrer" aria-label={`Ver el ${label} de ${p.name}`} />
      <img src={p.image} alt={p.name} loading="lazy" />
      <div className="card-top">
        <div className="badges">
          {p.country && <span className="flag" title={COUNTRIES[p.country]}>{flag(p.country)}</span>}
          {rank > 0 && rank <= 3 && <span className="badge hot">🔥 #{rank}</span>}
          {isNew(p) && <span className="badge new">NUEVA</span>}
        </div>
      </div>
      <div className="info">
        <h3>{p.name} {p.featured && <IconStar className="star" width={16} height={16} />}</h3>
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
