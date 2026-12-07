# Prompt untuk Mas Budi

Salin teks di bawah garis ke Mas Budi (Hermes). Ganti `<domain>` kalau domainnya sudah ada; kalau belum, hapus kalimat domainnya.

---

Mas Budi, tolong deploy situs Kedai Madya ke rip sebagai stack baru `kedai-madya`, polanya sama seperti stack sekukis yang Mas buat (Dockge, port hanya di IP Tailscale, publik lewat tunnel cloudflared, auto-update via cron user budi).

Panduan lengkapnya ada di repo publik `https://github.com/erzawansyah/kedai-madya`, file `docs/DEPLOY-RIP.md`. File stack siap pakai ada di `deploy/rip/` (compose.yaml, env.example, update.sh, auto-update.sh). Clone repo dulu, baca panduan itu sampai habis, lalu ikuti langkahnya berurutan. Jangan mengubah kode aplikasi dan jangan menyentuh stack lain.

Domain publiknya `<domain>`. Rute Cloudflare: `<domain>` → HTTP `kedai-madya:3000`. Kalau Mas tidak punya akses dashboard Cloudflare, kabari saya, nanti saya yang tambahkan.

Password admin buat acak di server sesuai panduan, lalu kirim ke saya lewat chat pribadi ini saja. Kalau ada langkah yang gagal atau tidak sesuai panduan, berhenti dan kirim log-nya ke saya. Setelah selesai, kirim laporan sesuai bagian 11 panduan.
