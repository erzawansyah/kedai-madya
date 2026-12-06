"use client";
import { startTransition, useActionState } from "react";
import type { ImportReportView, ImportState } from "./types";

function Report({ r }: { r: ImportReportView }) {
  return (
    <div className="report">
      <dl className="kv">
        <dt>Data terbaca</dt><dd>{r.fetched}</dd>
        <dt>Buku baru</dt><dd>{r.created}</dd>
        {r.source === "supabase" ? <><dt>Diperbarui</dt><dd>{r.updated}</dd></> : null}
        <dt>Dilewati (sudah ada)</dt><dd>{r.skipped}</dd>
        <dt>Sampul diunduh</dt><dd>{r.covers}</dd>
      </dl>
      {r.errors.length ? (
        <details>
          <summary>{r.errors.length} catatan gagal</summary>
          <ul>{r.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </details>
      ) : null}
    </div>
  );
}

function useImport(action: (s: ImportState, fd: FormData) => Promise<ImportState>) {
  const [state, run, pending] = useActionState<ImportState, FormData>(action, {});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return { state, run, pending, onSubmit };
}

function Result({ state }: { state: ImportState }) {
  return (
    <div aria-live="polite" className="form-msg">
      {state.error ? <div className="notice bad" role="alert" key={state.at}>{state.error}</div> : null}
      {state.ok ? <div className="notice ok" key={state.at}>{state.ok}</div> : null}
      {state.report ? <Report r={state.report} /> : null}
    </div>
  );
}

export function BookImport({ supabase, file, configured }: {
  supabase: (s: ImportState, fd: FormData) => Promise<ImportState>;
  file: (s: ImportState, fd: FormData) => Promise<ImportState>;
  configured: boolean;
}) {
  const a = useImport(supabase);
  const b = useImport(file);
  return (
    <div className="grid2">
      <section className="card" aria-labelledby="h-imp-sb">
        <h3 id="h-imp-sb">Katalog lama (Supabase)</h3>
        <p className="muted">Ambil semua buku dari katalog lama beserta sampulnya. Buku yang sudah pernah diimpor dilewati.</p>
        {!configured ? <div className="notice">Koneksi ke katalog lama belum diatur di server (SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY). Pakai impor file sebagai gantinya.</div> : null}
        <form action={a.run} onSubmit={a.onSubmit} className="form" aria-busy={a.pending || undefined}>
          <label className="check"><input type="checkbox" name="updateExisting" value="1" /> Perbarui juga buku yang sudah pernah diimpor</label>
          <div><button className="btn" type="submit" disabled={a.pending || !configured}>{a.pending ? "Mengimpor… (bisa beberapa menit)" : "Impor dari katalog lama (Supabase)"}</button></div>
          <Result state={a.state} />
        </form>
      </section>
      <section className="card" aria-labelledby="h-imp-file">
        <h3 id="h-imp-file">Dari file CSV / JSON</h3>
        <p className="muted">Kolom seperti tabel lama (<span className="mono">judul, penulis, tahun_terbit, penerbit, genre, kategori_buku, isbn, cover_url</span>) atau nama kolom CMS (<span className="mono">title, authors, year</span>). Judul yang sudah ada dilewati.</p>
        <form action={b.run} onSubmit={b.onSubmit} className="form" aria-busy={b.pending || undefined}>
          <div className="field">
            <label htmlFor="imp-file">File</label>
            <input id="imp-file" name="file" type="file" accept=".csv,.json,text/csv,application/json" required />
          </div>
          <label className="check"><input type="checkbox" name="covers" value="1" defaultChecked /> Unduh sampul dari kolom cover_url</label>
          <div><button className="btn" type="submit" disabled={b.pending}>{b.pending ? "Mengimpor…" : "Impor file"}</button></div>
          <Result state={b.state} />
        </form>
      </section>
    </div>
  );
}
