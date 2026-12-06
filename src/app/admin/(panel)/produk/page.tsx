import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listProducts, getMediaMap } from "@/lib/content/read";
import { PageHeader, Flash, Thumb, rupiah, Empty } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function ProdukPage(props: PageProps<"/admin/produk">) {
  await requireUser();
  const sp = await props.searchParams;
  const products = await listProducts(null, true);
  const media = await getMediaMap(products.map((p) => p.imageIds[0]));
  return (
    <>
      <PageHeader title="Produk kopi" lead="Biji dan bubuk kopi yang dijual. Tampil di halaman Kopi." actions={<Link className="btn" href="/admin/produk/baru">+ Tambah produk</Link>} />
      <Flash sp={sp} />
      {!products.length ? <Empty action={<Link className="btn" href="/admin/produk/baru">Tambah produk pertama</Link>}>Belum ada produk.</Empty> : (
        <table className="tbl">
          <thead><tr><th scope="col">Foto</th><th scope="col">Produk</th><th scope="col" className="num">Harga</th><th scope="col">Status</th><th scope="col" className="num">Urutan</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {products.map((p) => {
              const m = media.get(p.imageIds[0] ?? "");
              return (
                <tr key={p.id}>
                  <td><Thumb url={m?.url} alt="" ai={m?.aiGenerated} /></td>
                  <td><Link href={`/admin/produk/${p.id}`}><b>{p.name}</b></Link><div className="muted">{p.weight} · {p.roast}</div></td>
                  <td className="num">{rupiah(p.price)}</td>
                  <td>{p.published ? <span className="pill ok">Tampil</span> : <span className="pill">Disembunyikan</span>}</td>
                  <td className="num">{p.sort}</td>
                  <td><Link className="btn ghost sm" href={`/admin/produk/${p.id}`}>Ubah</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
