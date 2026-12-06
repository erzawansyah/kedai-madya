import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { saveSetting } from "./actions";
import { SETTING_LABELS as L } from "./labels";

export const dynamic = "force-dynamic";

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

function F({ name, value, type = "text", hint, required, wide, ...rest }: {
  name: string; value: string | number | null | undefined; type?: string; hint?: ReactNode; required?: boolean; wide?: boolean;
  step?: string; maxLength?: number; inputMode?: "numeric" | "decimal" | "tel"; placeholder?: string;
}) {
  const id = `set-${name}`;
  return (
    <div className="field" style={wide ? { gridColumn: "1 / -1" } : undefined}>
      <label htmlFor={id}>{L[name] ?? name}</label>
      <input id={id} name={name} type={type} defaultValue={value ?? ""} required={required} {...rest} />
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export default async function PengaturanPage(props: PageProps<"/admin/pengaturan">) {
  await requireUser("owner");
  const sp = await props.searchParams;
  const st = await getSettings();

  return (
    <>
      <PageHeader title="Info kedai" lead="Alamat, kontak, jam buka, dan rating yang tampil di seluruh situs. Hanya pemilik yang bisa mengubah halaman ini." />
      <Flash sp={sp} />

      <section className="card" id="site" aria-labelledby="h-site">
        <h2 id="h-site">Identitas dan kontak</h2>
        <ActionForm action={saveSetting} aria-label="Identitas dan kontak">
          <input type="hidden" name="key" value="site" />
          <div className="row">
            <F name="name" value={st.site.name} required maxLength={80} />
            <F name="instagram" value={st.site.instagram} required maxLength={60} hint="Tanpa @." />
            <F name="whatsapp" value={st.site.whatsapp} required inputMode="tel" hint="Format 62…, tanpa + dan spasi. Dipakai untuk tombol pesan via WA." />
          </div>
          <F name="tagline" value={st.site.tagline} required maxLength={200} wide />
          <div className="field">
            <label htmlFor="set-description">{L.description}</label>
            <textarea id="set-description" name="description" defaultValue={st.site.description} required maxLength={400} rows={3} />
            <span className="hint">Muncul di hasil pencarian Google.</span>
          </div>
          <div className="row">
            <F name="address" value={st.site.address} required maxLength={200} />
            <F name="district" value={st.site.district} required maxLength={120} />
          </div>
          <div className="row">
            <F name="mapsUrl" value={st.site.mapsUrl} type="url" required />
            <F name="routeUrl" value={st.site.routeUrl} type="url" required />
          </div>
          <div className="row">
            <F name="lat" value={st.site.lat} inputMode="decimal" required hint="Titik peta, mis. -7.9071856" />
            <F name="lng" value={st.site.lng} inputMode="decimal" required hint="mis. 112.5852537" />
            <F name="studioCredit" value={st.site.studioCredit} maxLength={120} />
          </div>
          <div><SubmitButton>Simpan identitas</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="card" id="hours" aria-labelledby="h-hours">
        <h2 id="h-hours">Jam buka</h2>
        <ActionForm action={saveSetting} aria-label="Jam buka">
          <input type="hidden" name="key" value="hours" />
          <div className="row">
            <F name="open" value={st.hours.open} type="time" required />
            <F name="close" value={st.hours.close} type="time" required />
            <F name="days" value={st.hours.days} required maxLength={60} placeholder="mis. Tiap hari" />
            <F name="timezone" value={st.hours.timezone} maxLength={40} />
          </div>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>{L.closedDays}</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
              {DAY_NAMES.map((d, i) => (
                <label key={d} className="check">
                  <input type="checkbox" name="closedDays" value={i} defaultChecked={(st.hours.closedDays ?? []).includes(i)} /> {d}
                </label>
              ))}
            </div>
            <span className="hint">Centang hari kedai tutup rutin. Kosongkan kalau buka tiap hari. Label &quot;{L.days}&quot; di atas tetap tampil apa adanya.</span>
          </fieldset>
          <F name="note" value={st.hours.note} maxLength={200} wide placeholder="mis. Tutup saat Idulfitri" hint="Opsional. Tampil di bawah jam buka." />
          <div><SubmitButton>Simpan jam buka</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="card" id="rating" aria-labelledby="h-rating">
        <h2 id="h-rating">Rating</h2>
        <p className="muted">Salin dari profil Google Maps Kedai Madya. Jangan dikira-kira.</p>
        <ActionForm action={saveSetting} aria-label="Rating">
          <input type="hidden" name="key" value="rating" />
          <div className="row">
            <F name="score" value={st.rating.score} type="number" step="0.1" required hint="0 sampai 5." />
            <F name="count" value={st.rating.count} type="number" required />
            <F name="source" value={st.rating.source} maxLength={40} />
          </div>
          <div><SubmitButton>Simpan rating</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="card" id="links" aria-labelledby="h-links">
        <h2 id="h-links">Tautan lain</h2>
        <ActionForm action={saveSetting} aria-label="Tautan lain">
          <input type="hidden" name="key" value="links" />
          <div className="row">
            <F name="shopee" value={st.links.shopee} type="url" />
            <F name="remi" value={st.links.remi} type="url" />
            <F name="katalogLama" value={st.links.katalogLama} type="url" />
          </div>
          <p className="hint muted">Kosongkan kalau tidak dipakai.</p>
          <div><SubmitButton>Simpan tautan</SubmitButton></div>
        </ActionForm>
      </section>
    </>
  );
}
