import { asc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Flash, fmtDate } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, SubmitButton } from "@/components/admin/form";
import { createUser, resetPassword, setRole, toggleDisabled } from "./actions";

export const dynamic = "force-dynamic";

export default async function PenggunaPage(props: PageProps<"/admin/pengguna">) {
  const me = await requireUser("owner");
  const sp = await props.searchParams;
  const users = await db.select({ id: s.users.id, username: s.users.username, name: s.users.name, role: s.users.role, disabled: s.users.disabled, createdAt: s.users.createdAt })
    .from(s.users).orderBy(asc(s.users.createdAt));

  return (
    <>
      <PageHeader title="Pengguna" lead="Siapa saja yang bisa masuk dashboard. Pemilik bisa mengubah info kedai dan pengguna; editor hanya mengurus konten." />
      <Flash sp={sp} />

      <div className="card">
        <ul className="list">
          {users.map((u) => (
            <li key={u.id} style={{ display: "block" }}>
              <div className="section-head" style={{ marginBottom: 6 }}>
                <div>
                  <b>{u.name}</b> <span className="mono muted">@{u.username}</span>{" "}
                  <span className={`pill ${u.role === "owner" ? "warn" : ""}`}>{u.role === "owner" ? "Pemilik" : "Editor"}</span>{" "}
                  {u.disabled ? <span className="pill bad">Nonaktif</span> : <span className="pill ok">Aktif</span>}{" "}
                  {u.id === me.id ? <span className="pill">Kamu</span> : null}
                  <div className="meta">Dibuat {fmtDate(u.createdAt)}</div>
                </div>
                {u.id !== me.id ? (
                  <ConfirmForm action={toggleDisabled} hidden={{ id: u.id }} label={u.disabled ? "Aktifkan" : "Nonaktifkan"} className={u.disabled ? "btn sm" : "btn ghost sm"}
                    danger={!u.disabled} confirmLabel={u.disabled ? "Ya, aktifkan" : "Ya, nonaktifkan"}
                    title={u.disabled ? `Aktifkan ${u.name}?` : `Nonaktifkan ${u.name}?`}
                    message={u.disabled ? "Dia bisa masuk dashboard lagi dengan password lamanya." : "Dia langsung keluar dari dashboard dan tidak bisa masuk sampai diaktifkan lagi. Token agent miliknya juga ikut tidak berlaku."} />
                ) : null}
              </div>
              <div className="grid2">
                <details className="add">
                  <summary>Ganti peran</summary>
                  <ActionForm action={setRole} aria-label={`Ganti peran ${u.name}`}>
                    <input type="hidden" name="id" value={u.id} />
                    <div className="field">
                      <label htmlFor={`role-${u.id}`}>Peran</label>
                      <select id={`role-${u.id}`} name="role" defaultValue={u.role}>
                        <option value="editor">Editor (konten saja)</option>
                        <option value="owner">Pemilik (semua)</option>
                      </select>
                    </div>
                    <div><SubmitButton className="btn sm">Simpan peran</SubmitButton></div>
                  </ActionForm>
                </details>
                <details className="add">
                  <summary>Ganti password</summary>
                  <ActionForm action={resetPassword} resetOnOk aria-label={`Ganti password ${u.name}`}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="text" name="username" value={u.username} autoComplete="username" readOnly hidden />
                    <div className="field">
                      <label htmlFor={`pw-${u.id}`}>Password baru</label>
                      <input id={`pw-${u.id}`} name="password" type="password" minLength={10} required autoComplete="new-password" />
                      <span className="hint">Minimal 10 karakter. {u.id !== me.id ? "Dia akan dikeluarkan dari semua perangkat." : ""}</span>
                    </div>
                    <div><SubmitButton className="btn sm">Ganti password</SubmitButton></div>
                  </ActionForm>
                </details>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <section className="card" aria-labelledby="h-new" style={{ marginTop: 16 }}>
        <h2 id="h-new">Tambah pengguna</h2>
        <ActionForm action={createUser} aria-label="Tambah pengguna">
          <div className="row">
            <div className="field"><label htmlFor="nu-name">Nama</label><input id="nu-name" name="name" required maxLength={80} placeholder="mis. Fajar" /></div>
            <div className="field"><label htmlFor="nu-username">Username</label><input id="nu-username" name="username" required pattern="[a-zA-Z0-9._\-]{3,32}" autoCapitalize="none" spellCheck={false} autoComplete="off" /><span className="hint">Huruf kecil, tanpa spasi.</span></div>
            <div className="field">
              <label htmlFor="nu-role">Peran</label>
              <select id="nu-role" name="role" defaultValue="editor">
                <option value="editor">Editor (konten saja)</option>
                <option value="owner">Pemilik (semua)</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="nu-pw">Password</label><input id="nu-pw" name="password" type="password" minLength={10} required autoComplete="new-password" /><span className="hint">Minimal 10 karakter.</span></div>
            <div className="field"><label htmlFor="nu-pw2">Ulangi password</label><input id="nu-pw2" name="password2" type="password" minLength={10} required autoComplete="new-password" /></div>
          </div>
          <div><SubmitButton>Buat pengguna</SubmitButton></div>
        </ActionForm>
      </section>
    </>
  );
}
