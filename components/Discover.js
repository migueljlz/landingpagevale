"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRIES, flag } from "@/lib/countries";
import { compact } from "@/lib/format";
import { comparable, similarity } from "@/lib/similar";
import { IconTelegram, IconPatreon, IconFanvue, IconTiktok, IconInstagram, IconX, IconUsers } from "./Icons";
import AgeGate from "./AgeGate";
import Photo from "./Photo";
import { calm } from "./motion";

const PLAT = {
  telegram: { label: "Telegram", Icon: IconTelegram, cta: "Ver perfil" },
  patreon: { label: "Patreon", Icon: IconPatreon, cta: "Ver su Patreon", btn: "pt-btn" },
  fanvue: { label: "Fanvue", Icon: IconFanvue, cta: "Ver su Fanvue", btn: "fv-btn" },
  tiktok: { label: "TikTok", Icon: IconTiktok, cta: "Ver su TikTok", btn: "tk-btn" },
  instagram: { label: "Instagram", Icon: IconInstagram, cta: "Ver su Instagram", btn: "ig-btn" },
};
const SWIPE = 110; // px para que cuente como deslizar

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// El avance se guarda en esta pestaña: al abrir una ficha y volver, se sigue en la misma tarjeta
const SAVED = "mf_disc";
const ids = (l) => l.map((p) => p.id);

const open = (p) => {
  if (p.platform === "telegram") window.location.href = `/chica/${p.id}`;
  else window.open(`/go/${p.id}`, "_blank", "noopener");
};

export default function Discover({ items, siteName }) {
  const all = useMemo(() => items.map((p) => ({ ...p, ...comparable(p, p.platform) })), [items]);
  const counts = useMemo(() => Object.fromEntries(Object.keys(PLAT).map((k) => [k, all.filter((p) => p.platform === k).length])), [all]);
  const [plat, setPlat] = useState("all");
  const [queue, setQueue] = useState(null); // por ver (la primera es la de arriba)
  const [history, setHistory] = useState([]); // [{ item, dir, queueBefore }]
  const [liked, setLiked] = useState([]);
  const [toast, setToast] = useState("");
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState(null); // "left" | "right"
  const [hearts, setHearts] = useState(null); // corazones del último "me gusta"
  const start = useRef(null);
  const moved = useRef(0);

  // Baraja (en el navegador, para que sea distinto cada vez)
  function restart(k) {
    setPlat(k);
    setQueue(shuffle(k === "all" ? all : all.filter((p) => p.platform === k)));
    setHistory([]);
  }

  // Al abrir: sigue donde se quedó en esta pestaña o, si es la primera vez, baraja
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVED));
      const byId = new Map(all.map((p) => [p.id, p]));
      const back = (l) => l.map((id) => byId.get(id)).filter(Boolean);
      const last = back(s.queue);
      if (last.length && (s.plat === "all" || PLAT[s.plat])) {
        setPlat(s.plat);
        setQueue(last);
        setLiked(back(s.liked));
        setHistory(s.history.filter((h) => byId.has(h.id)).map((h) => ({ item: byId.get(h.id), dir: h.dir, queueBefore: back(h.before) })));
        return;
      }
    } catch {}
    restart("all");
  }, [all]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!queue) return;
    try {
      sessionStorage.setItem(SAVED, JSON.stringify({
        plat, queue: ids(queue), liked: ids(liked),
        history: history.slice(-10).map((h) => ({ id: h.item.id, dir: h.dir, before: ids(h.queueBefore) })),
      }));
    } catch {}
  }, [plat, queue, liked, history]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!hearts) return;
    const t = setTimeout(() => setHearts(null), 1300);
    return () => clearTimeout(t);
  }, [hearts]);

  // Corazones que suben y una vibración corta (en iPhone la web no puede vibrar)
  function celebrate() {
    if (calm()) return;
    navigator.vibrate?.(18);
    setHearts({
      key: Date.now(),
      list: Array.from({ length: 12 }, (_, i) => ({
        "--x": `${Math.round((Math.random() - 0.5) * 260)}px`,
        "--y": `${-Math.round(160 + Math.random() * 240)}px`,
        "--r": `${Math.round((Math.random() - 0.5) * 70)}deg`,
        fontSize: `${Math.round(18 + Math.random() * 24)}px`,
        animationDelay: `${i * 22}ms`,
      })),
    });
  }

  const current = queue?.[0];

  function decide(dir) {
    if (!current || leaving) return;
    setLeaving(dir);
    if (dir === "right") celebrate();
    const before = queue;
    setTimeout(() => {
      const [item, ...rest] = before;
      let next = rest;
      if (dir === "right") {
        setLiked((l) => (l.some((x) => x.id === item.id) ? l : [item, ...l]));
        // Las más parecidas pasan al frente (las 6 mejores, en orden aleatorio)
        const scored = rest.map((p) => ({ p, s: similarity(item, p) + Math.random() * 0.5 })).sort((a, b) => b.s - a.s);
        const top = scored.slice(0, 6).filter((x) => x.s >= 1).map((x) => x.p);
        if (top.length) {
          setToast(`❤️ Te mostramos chicas parecidas a ${item.name}`);
          const front = new Set(ids(top));
          next = [...shuffle(top), ...rest.filter((p) => !front.has(p.id))];
        }
      }
      setHistory((h) => [...h.slice(-30), { item, dir, queueBefore: before }]);
      setQueue(next);
      setLeaving(null);
      setDrag({ x: 0, y: 0, active: false });
    }, 260);
  }

  function undo() {
    const last = history[history.length - 1];
    if (!last || leaving) return;
    setHistory((h) => h.slice(0, -1));
    setQueue(last.queueBefore);
    if (last.dir === "right") setLiked((l) => l.filter((x) => x.id !== last.item.id));
  }

  // Teclado: ← descartar, → me gusta, Enter abrir, Retroceso deshacer
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") decide("left");
      else if (e.key === "ArrowRight") decide("right");
      else if (e.key === "Enter" && current) open(current);
      else if (e.key === "Backspace") undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onDown = (e) => {
    if (leaving || e.target.closest("button, a")) return;
    start.current = { x: e.clientX, y: e.clientY };
    moved.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e) => {
    if (!start.current) return;
    const x = e.clientX - start.current.x, y = e.clientY - start.current.y;
    moved.current = Math.max(moved.current, Math.hypot(x, y));
    setDrag({ x, y, active: true });
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (moved.current < 8) { setDrag({ x: 0, y: 0, active: false }); if (current) open(current); return; }
    if (drag.x > SWIPE) decide("right");
    else if (drag.x < -SWIPE) decide("left");
    else setDrag({ x: 0, y: 0, active: false });
  };

  const x = leaving ? (leaving === "right" ? 1 : -1) * (typeof window !== "undefined" ? window.innerWidth : 800) : drag.x;
  const y = leaving ? drag.y : drag.y * 0.3;
  const topStyle = {
    transform: `translate(${x}px, ${y}px) rotate(${x / 18}deg)`,
    transition: drag.active && !leaving ? "none" : "transform .26s ease-out",
  };
  const like = Math.max(0, Math.min(1, x / SWIPE)), nope = Math.max(0, Math.min(1, -x / SWIPE));
  const total = plat === "all" ? all.length : counts[plat];
  const seen = total - (queue?.length ?? 0);

  return (
    <div className="disc">
      <header className="disc-top">
        <a href="/" className="pp-back">← Galería</a>
        <b className="disc-logo">{siteName}</b>
        <span className="disc-count">{queue ? `${current ? seen + 1 : total} / ${total}` : ""}</span>
      </header>

      <div className="disc-filters">
        {[["all", "Todas", all.length], ...Object.entries(PLAT).map(([k, v]) => [k, v.label, counts[k]])]
          .filter(([, , n]) => n > 0)
          .map(([k, l, n]) => (
            <button key={k} className={`chip ${plat === k ? "on" : ""}`} onClick={() => k !== plat && restart(k)}>{l} <small>{n}</small></button>
          ))}
      </div>

      <div className="disc-stage">
        {queue === null ? null : current ? (
          <>
            {queue.slice(1, 3).reverse().map((p, i, arr) => (
              <Card key={p.id} p={p} style={{ transform: `scale(${1 - (arr.length - i) * 0.04}) translateY(${(arr.length - i) * 14}px)` }} back />
            ))}
            <Card key={current.id} p={current} style={topStyle} like={like} nope={nope}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          </>
        ) : (
          <div className="disc-end">
            <div style={{ fontSize: 46 }}>💞</div>
            <h2>¡Ya las viste todas!</h2>
            {liked.length > 0 && (
              <>
                <p>Te gustaron {liked.length}:</p>
                <div className="disc-liked">
                  {liked.map((p) => (
                    <button key={p.id} onClick={() => open(p)} title={p.name}><Photo src={p.image} w={96} alt={p.name} /><span>{p.name}</span></button>
                  ))}
                </div>
              </>
            )}
            <button className="btn-primary" onClick={() => restart(plat)}>🔄 Volver a empezar</button>
          </div>
        )}
        {hearts && <div className="hearts" key={hearts.key} aria-hidden="true">{hearts.list.map((st, i) => <i key={i} style={st}>❤️</i>)}</div>}
        {toast && <div className="disc-toast">{toast}</div>}
      </div>

      {current && (
        <div className="disc-actions">
          <button className="da small" onClick={undo} disabled={!history.length} aria-label="Deshacer" title="Deshacer (Retroceso)">↺</button>
          <button className="da nope" onClick={() => decide("left")} aria-label="Descartar" title="Descartar (←)"><IconX width={30} height={30} /></button>
          <button className="da like" onClick={() => decide("right")} aria-label="Me gusta, ver parecidas" title="Más como ella (→)">❤</button>
          <button className="da small" onClick={() => open(current)} aria-label="Abrir perfil" title="Abrir (Enter)">↗</button>
        </div>
      )}
      <p className="disc-hint">← descartar · → ver chicas parecidas · toca la foto para abrirla</p>
      {liked.length > 0 && current && <p className="disc-hint">❤️ {liked.length} te {liked.length === 1 ? "gustó" : "gustaron"}</p>}
      <AgeGate siteName={siteName} />
    </div>
  );
}

function Card({ p, style, like = 0, nope = 0, back, ...handlers }) {
  const { label, Icon, cta, btn = "" } = PLAT[p.platform];
  return (
    <div className={`disc-card ${back ? "back" : ""}`} data-chica={!back && p.platform === "telegram" ? p.id : undefined} style={style} {...handlers}>
      <Photo src={p.image} w={640} alt={p.name} draggable={false} />
      {!back && (
        <>
          <span className="disc-stamp like" style={{ opacity: like }}>MÁS ASÍ</span>
          <span className="disc-stamp nope" style={{ opacity: nope }}>PASO</span>
          <div className="disc-info">
            <div className="disc-badges">
              <span className={`disc-plat ${p.platform}`}><Icon width={13} height={13} /> {label}</span>
              {p.country && <span className="disc-flag" title={COUNTRIES[p.country]}>{flag(p.country)}</span>}
              {p.members > 0 && <span className="disc-flag"><IconUsers width={13} height={13} /> {compact(p.members)}</span>}
            </div>
            <h2>{p.name}</h2>
            {p.bio && <p>{p.bio}</p>}
            {p.tags.length > 0 && <div className="tags">{p.tags.slice(0, 4).map((t) => <span key={t}>#{t}</span>)}</div>}
            <a className={`tg-btn ${btn}`}
              href={p.platform === "telegram" ? `/chica/${p.id}` : `/go/${p.id}`}
              {...(p.platform === "telegram" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
              <Icon width={18} height={18} /> {cta}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
