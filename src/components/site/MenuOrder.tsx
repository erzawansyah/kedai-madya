"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Minus, NotebookPen, Plus } from "lucide-react";
import { WA_HELLO, rupiah, waDisplay, waLink } from "./format";
import { resetWa, setWa } from "./wa-store";
import { type Hours, type OpenState, fromMin, nextOpenLabel, openState, shopNow, toMin } from "./hours";

export type MenuCat = { id: string; name: string; description: string; items: { id: string; name: string; price: number; tag: string | null }[] };

const NAME_KEY = "madya-nama";
const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ASAP = "Secepatnya";
const STEP = 30;

/** Arrival slots for today: every half hour from opening (keeping its minutes) up to 30 minutes before closing,
 *  skipping times already past. Empty when the shop does not open again today. */
function todaySlots(h: Hours, st: OpenState, nowMin: number) {
  const o = toMin(h.open);
  let c = toMin(h.close);
  if (c <= o) c += 1440; // closes after midnight
  let t = nowMin;
  if (st.open && c > 1440 && t < c - 1440) t += 1440; // after midnight, still inside last night's shift
  const inShift = t >= o && t < c;
  if (!st.open && !(st.nextIn === 0 && t < o)) return [];
  if (st.open && !inShift) return []; // open on yesterday's overnight shift only: keep it simple, just "Secepatnya"
  const out: string[] = [];
  for (let m = o; m <= c - STEP; m += m === o && o % STEP ? STEP - (o % STEP) : STEP) {
    if (m > t) out.push(fromMin(m));
  }
  return out;
}

/** Menu chips + item list + order tray. The tray builds a WhatsApp message and also drives the floating WA button. */
export function MenuOrder({ menu, whatsapp, hours, side }: { menu: MenuCat[]; whatsapp: string; hours: Hours; side: React.ReactNode }) {
  const [filter, setFilter] = useState<string>("all");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [arrive, setArrive] = useState(ASAP);
  // Shop clock (timezone + weekday), only known in the browser; refreshed every minute.
  const [now, setNow] = useState<{ day: number; min: number } | null>(null);
  const [name, setName] = useState("");
  const trayRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => new Map(menu.flatMap((c) => c.items.map((i) => [i.id, i] as const))), [menu]);

  const { open, close, timezone } = hours;
  const closedKey = (hours.closedDays ?? []).join(",");
  useEffect(() => {
    const tick = () => setNow(shopNow(timezone));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [timezone]);

  // Arrival options: "Secepatnya" plus today's remaining slots between opening and closing.
  const { slots, status } = useMemo(() => {
    if (!now) return { slots: [ASAP], status: null as string | null };
    const h: Hours = { open, close, timezone, closedDays: closedKey ? closedKey.split(",").map(Number) : [] };
    const st = openState(h, now);
    const next = nextOpenLabel(h, st);
    let msg: string | null = null;
    if (!st.open) {
      const head = st.closedToday ? "Hari ini kedai tutup" : "Kedai lagi tutup";
      msg = next ? `${head}. Buka lagi ${next}, pesananmu dibaca waktu buka.` : `${head}.`;
    }
    return { slots: [ASAP, ...todaySlots(h, st, now.min)], status: msg };
  }, [now, open, close, timezone, closedKey]);
  // A slot can expire while the page is open; fall back to "Secepatnya".
  const arriveValue = slots.includes(arrive) ? arrive : ASAP;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a value that only exists in the browser
      if (saved) setName(saved);
    } catch {}
  }, []);

  const lines = Object.entries(cart).filter(([id, q]) => q > 0 && items.has(id));
  const total = lines.reduce((t, [id, q]) => t + items.get(id)!.price * q, 0);
  const count = lines.reduce((n, [, q]) => n + q, 0);

  const nm = name.trim();
  const rows = lines.map(([id, q]) => {
    const it = items.get(id)!;
    return `- ${q}x ${it.name} (${rupiah(it.price * q)})`;
  });
  const message = lines.length
    ? `Halo Kedai Madya! ${nm ? `Aku ${nm}, mau` : "Mau"} pesan ini ya:\n${rows.join("\n")}\nTotal: ${rupiah(total)}\nMampir: ${arriveValue === ASAP ? "secepatnya" : "hari ini jam " + arriveValue}\nTerima kasih!`
    : WA_HELLO;
  const href = waLink(whatsapp, message);

  // Share the order with the floating WA button in the layout.
  useEffect(() => {
    setWa({ href, count });
  }, [href, count]);
  // Layout-effect cleanup runs in the navigation commit. A passive cleanup would wait until the
  // page view transition finishes, leaving the WA button on the next page with this order for ~0.4s.
  useLayoutEffect(() => () => resetWa(), []);

  // Hide the floating button while the tray itself is on screen (desktop layout only).
  useEffect(() => {
    const el = trayRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => setWa({ hidden: en.isIntersecting && innerWidth > 980 }), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function fly(from: HTMLElement) {
    if (reduceMotion()) return;
    const target = innerWidth > 980 ? trayRef.current : document.getElementById("wa");
    if (!target) return;
    const a = from.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const d = document.createElement("span");
    d.className = "dot";
    d.style.left = a.left + a.width / 2 - 8 + "px";
    d.style.top = a.top + a.height / 2 - 8 + "px";
    (listRef.current?.closest(".madya") ?? document.body).appendChild(d);
    const dx = t.left + 30 - (a.left + a.width / 2);
    const dy = t.top + 24 - (a.top + a.height / 2);
    const anim = d.animate(
      [
        { transform: "translate(0,0) scale(1)" },
        { transform: `translate(${dx / 2}px,${dy / 2 - 40}px) scale(1.2)` },
        { transform: `translate(${dx}px,${dy}px) scale(.5)` },
      ],
      { duration: 600, easing: "cubic-bezier(.3,.7,.4,1)" },
    );
    anim.onfinish = () => {
      d.remove();
      target.animate([{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: 300 });
    };
    setTimeout(() => d.remove(), 900);
  }

  function change(id: string, delta: 1 | -1, btn: HTMLElement) {
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + delta) }));
    if (delta > 0) fly(btn);
  }

  function pick(k: string) {
    setFilter(k);
    if (reduceMotion()) return;
    requestAnimationFrame(() => {
      listRef.current?.querySelectorAll<HTMLElement>(".cat:not([hidden])").forEach((c) =>
        c.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 350 }),
      );
    });
  }

  return (
    <div className="menu-grid">
      <div>
        <div className="chips" role="group" aria-label="Saring kategori menu">
          <button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => pick("all")}>Semua</button>
          {menu.map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={filter === c.id} onClick={() => pick(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <div ref={listRef}>
          {menu.map((c) => (
            <div key={c.id} className="cat" hidden={filter !== "all" && filter !== c.id}>
              <div className="cat-h">
                <h3>{c.name}</h3>
                {c.description && <span>{c.description}</span>}
              </div>
              <div className="items">
                {c.items.map((it) => {
                  const q = cart[it.id] ?? 0;
                  return (
                    <div key={it.id} className={q > 0 ? "item picked" : "item"}>
                      {it.tag && <span className="tag">{it.tag}</span>}
                      <b>{it.name}</b>
                      <div className="qty">
                        <button type="button" className="minus" aria-label={`Kurangi ${it.name}`} onClick={(e) => change(it.id, -1, e.currentTarget)}>
                          <Minus aria-hidden="true" />
                        </button>
                        <output aria-label={`Jumlah ${it.name}`}>{q}</output>
                        <button type="button" className="add" aria-label={`Tambah ${it.name}`} onClick={(e) => change(it.id, 1, e.currentTarget)}>
                          <Plus aria-hidden="true" />
                        </button>
                      </div>
                      <span className="pr">{rupiah(it.price)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <aside className="menu-side">
        <div className="tray" id="tray" ref={trayRef} aria-live="polite">
          <h3><NotebookPen aria-hidden="true" />Catatan pesanan</h3>
          {!lines.length && <p className="empty">Belum ada pilihan. Ketuk + di menu, nanti catatannya muncul di sini.</p>}
          <ul>
            {lines.map(([id, q]) => {
              const it = items.get(id)!;
              return (
                <li key={id}>
                  <span>{q}× {it.name}</span>
                  <span>{rupiah(it.price * q)}</span>
                </li>
              );
            })}
          </ul>
          {lines.length > 0 && (
            <div className="total"><span>Total</span><span>{rupiah(total)}</span></div>
          )}
          <label htmlFor="arrive">Mampir jam berapa?</label>
          <select id="arrive" value={arriveValue} onChange={(e) => setArrive(e.target.value)} aria-describedby={status ? "arrive-note" : undefined}>
            {slots.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {status && <p className="note" id="arrive-note">{status}</p>}
          <label htmlFor="nama">Nama (biar gampang dipanggil)</label>
          <input
            id="nama"
            autoComplete="given-name"
            placeholder="Misal: Dimas"
            maxLength={40}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              try {
                localStorage.setItem(NAME_KEY, e.target.value);
              } catch {}
            }}
          />
          <a className="btn" href={href} target="_blank" rel="noopener">
            <MessageCircle aria-hidden="true" />
            Kirim ke WhatsApp
          </a>
          <p className="note">
            Nomor WA {waDisplay(whatsapp)}. Harga dari kartu menu di meja, bisa berubah sewaktu-waktu.
          </p>
        </div>
        {side}
      </aside>
    </div>
  );
}
