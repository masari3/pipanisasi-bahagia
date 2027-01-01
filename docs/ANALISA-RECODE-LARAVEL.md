# Analisa Recode pipanisasi-bahagia ke Laravel

Status: DRAFT untuk persetujuan Abdullah (2027-01-01). Belum ada kode Laravel
yang dibuat; repo Next.js tetap berjalan seperti biasa sampai keputusan diambil.

## Pemicu

Hosting cPanel yang dimiliki yayasan punya PostgreSQL tetapi **tidak ada
Node.js dan tidak ada Git deploy** (paket tanpa layanan tersebut, keterbatasan
dana). Aplikasi Next.js tidak bisa berjalan di sana. Laravel (PHP) bisa:
upload zip lewat File Manager adalah cara deploy standar cPanel, tanpa SSH,
tanpa biaya tambahan.

## Kondisi aplikasi saat ini (basis estimasi)

- 19.351 baris kode `src/` (TypeScript/TSX), 36 halaman, 38 route API.
- 22 model Prisma (User/RBAC, Kegiatan, Proposal, Rab/RabItem, Donatur,
  Donasi, Pengeluaran, Agenda, Dokumentasi, Laporan, Notification,
  ActivityLog, Media, Setting).
- Menu 1-7 selesai dengan blueprint + test (86 test E2E hijau, CI hijau).
- Menu 8-24 belum dikerjakan di stack mana pun — pekerjaan itu tetap harus
  dilakukan, recode tidak menambahnya.
- Belum ada data produksi; database masih seed contoh. **Tidak ada migrasi
  data yang menyakitkan.**

## Yang bisa dipindah apa adanya (tidak hilang)

1. Seluruh blueprint per menu (`docs/blueprints/`) dan checklist eksekusi —
   ini spesifikasi bisnisnya, stack-agnostik.
2. Desain skema database (22 model -> migration Laravel, PostgreSQL tetap
   dipakai karena cPanel menyediakannya; MySQL juga bisa bila perlu).
3. Aturan bisnis yang sudah diputuskan: approve RAB = target dana, OPERATOR
   boleh baca donatur, anti-duplikat email/HP, role per menu, dsb.
4. Desain UI publik (teal-oranye, struktur halaman) dan data seed realistis.
5. 86 test E2E sebagai spesifikasi perilaku (ditulis ulang sebagai Feature
   test Laravel, bukan diterjemahkan baris per baris).

Yang benar-benar ditulis ulang: kode aplikasi (controller/model/Blade atau
Inertia), auth (Breeze/Fortify menggantikan NextAuth), dan test.

## Pilihan stack Laravel

| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| **Laravel + Blade + Livewire/Alpine + Tailwind** (rekomendasi) | Deploy cPanel paling sederhana (zip, tanpa build Node di server; aset dibuild lokal lalu ikut zip), satu bahasa, Filament bisa dipakai untuk admin CRUD cepat | UI React yang ada ditulis ulang ke Blade |
| Laravel + Inertia + React | Komponen React sebagian bisa dipakai lagi | Tetap butuh build Vite (lokal, hasil ikut zip — bisa), dua bahasa, kompleksitas lebih tinggi untuk tim kecil |
| Filament penuh untuk admin + Blade publik | CRUD admin sangat cepat | Tampilan admin generik, kustomisasi alur khusus (RAB, verifikasi) tetap perlu kerja |

Rekomendasi: **Blade + Livewire + Tailwind**, admin dibangun custom mengikuti
desain sekarang, Filament hanya bila ingin mempercepat menu CRUD sederhana.

## Estimasi waktu (dikerjakan Bejo + review Abdullah, pola menu per menu)

Basis: kecepatan teramati 31 Des-1 Jan (Menu 6 dan 7 masing-masing selesai
dalam satu sesi termasuk blueprint, test, commit, push).

| Fase | Isi | Estimasi |
|---|---|---|
| 0 | Keputusan + setup repo Laravel, CI, konvensi | 0,5 hari |
| 1 | Fondasi: layout publik+admin, auth, RBAC (Menu 1-2) | 1-2 hari |
| 2 | Dashboard + Kegiatan + Proposal (Menu 3-5) | 2-3 hari |
| 3 | RAB + Master Donatur (Menu 6-7) = **paritas dengan sekarang** | 1-2 hari |
| 4 | Seed realistis + test paritas + deploy pertama ke cPanel (zip) | 1 hari |
| | **Total sampai paritas** | **6-9 hari kerja fokus** (kalender santai ~2 minggu) |

Menu 8-24 setelah paritas: estimasi sama seperti di Next.js (blueprint ->
implementasi -> test per menu), tidak dihitung sebagai biaya recode.
Di Laravel beberapa menu justru lebih cepat (export Excel/PDF, email,
notifikasi adalah ekosistem matang: Maatwebsite, DomPDF, Notification).

Pembanding bila tetap Next.js: nol biaya recode, tetapi deploy produksi
menunggu VPS aktif / upgrade paket hosting / free tier — masalahnya tidak
selesai, hanya ditunda.

## Risiko dan mitigasi

1. **Paritas fitur meleset** -> blueprint + test lama jadi acuan penerimaan;
   menu dianggap selesai hanya bila perilaku sama (termasuk pesan error 403/409).
2. **Dua codebase hidup bersamaan** -> Next.js dibekukan (freeze) sejak
   keputusan recode; tidak ada fitur baru di Next.js, repo lama jadi arsip
   referensi. Satu sumber kebenaran: repo Laravel.
3. **Versi PHP cPanel** -> cek dulu PHP >= 8.2 tersedia di cPanel
   (MultiPHP Manager); Laravel 12 butuh PHP 8.2+. Bila hanya 8.1, pakai
   Laravel 11. Ini satu-satunya cek yang bisa menggagalkan rencana.
4. **Deploy manual rawan salah** -> script paket rilis: satu perintah membuat
   zip berisi aplikasi + `public/build` + panduan langkah File Manager;
   `.env` produksi tidak pernah ikut zip; folder `storage` dan upload
   dipisah agar tidak tertimpa extract.
5. **Queue/cron terbatas di shared hosting** -> hindari queue worker permanen;
   gunakan `sync`/database queue + cron cPanel per menit bila perlu
   (notifikasi email cukup dengan pola ini).
6. **Kehilangan momentum** -> urutan fase meniru urutan menu yang sudah
   terbukti; setiap fase commit+push+checklist seperti aturan tetap.
7. **Data** -> belum produksi, jadi cukup seed ulang; bila nanti ada data
   asli sebelum recode selesai, sediakan importer CSV per tabel inti.

## Checklist recode (baru jalan setelah disetujui)

- [ ] Keputusan Abdullah: recode Laravel / tetap Next.js
- [ ] Cek versi PHP di cPanel (>= 8.2) dan ekstensi (pgsql, mbstring, xml, curl, zip, gd/intl)
- [ ] Repo Laravel baru + CI (Pest/PHPUnit) + konvensi commit/checklist
- [ ] Fase 1: layout publik+admin, auth, RBAC, profil
- [ ] Fase 2: dashboard, kegiatan+arsip, proposal versi/revisi/lampiran
- [ ] Fase 3: RAB (approve = target dana), master donatur (anti-duplikat, riwayat)
- [ ] Seed realistis setara sekarang
- [ ] Test paritas menu 1-7 hijau
- [ ] Paket rilis zip + panduan deploy File Manager, deploy pertama ke cPanel
- [ ] Freeze repo Next.js (README menunjuk ke repo Laravel)
- [ ] Lanjut Menu 8 Dana Masuk di Laravel (blueprint dulu)
