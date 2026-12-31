# Blueprint Menu 6 — RAB dan Item RAB

Status: DRAFT untuk persetujuan Abdullah (2027-01-01). Belum ada kode yang diubah.

## 1. Audit keadaan awal

- Route ada: `GET/POST /api/rab`, `GET/PUT/DELETE /api/rab/[id]`.
  UI ada: daftar `/rab`, tambah `/rab/new`, detail `/rab/[id]` (478 baris).
  Menu sidebar "RAB" sudah terhubung.
- Model: `Rab` (kegiatanId, kodeRab unik, judul, total Decimal, status
  `DRAFT | APPROVED | REVISION`) dan `RabItem` (namaItem, kategori
  `MATERIAL | TRANSPORTASI | KONSUMSI | TENAGA | PERALATAN | LAINNYA`,
  volume, satuan, hargaSatuan, jumlah, keterangan). Satu kegiatan boleh
  punya banyak RAB; proposal dapat menunjuk satu RAB.
- Blueprint.md bagian 7: `jumlah = volume × harga_satuan`,
  `total RAB = SUM(jumlah)`, kategori seperti enum di atas, tampilan tabel.
- Seed contoh: 8 RAB (satu per kegiatan), item per kategori, total = target dana.

## 2. Temuan dari inspeksi kode

| Temuan | Bukti | Dampak |
|---|---|---|
| Mutasi tanpa cek role | POST/PUT/DELETE hanya cek sesi | User login role apa pun (termasuk DONATUR) bisa membuat, mengubah, menyetujui, menghapus RAB |
| `jumlah` dipercaya dari klien | POST/PUT menyimpan `item.jumlah` apa adanya | Jumlah bisa tidak sama dengan volume × hargaSatuan; total ikut salah |
| Tanpa validasi server | tidak ada Zod; volume/harga negatif, kategori invalid, judul kosong lolos sampai Prisma | Error 500 bocor `String(error)`, data kotor |
| Transisi status bebas | PUT menerima `status` apa saja | DRAFT bisa langsung APPROVED oleh pembuatnya; RAB APPROVED bisa diedit/dihapus |
| Edit item tidak transaksional | PUT `deleteMany` lalu create satu-satu tanpa `$transaction` | Gagal di tengah = item lama hilang, total tidak konsisten |
| Hard delete | DELETE menghapus RAB + item | RAB yang sudah dipakai proposal/approved hilang tanpa histori |
| kodeRab rawan tabrakan | `RAB-${Date.now().slice(-6)}` | Dua RAB dibuat berdekatan bisa bentrok unique |
| Pagination/filter tak tervalidasi | page/limit/status langsung dipakai | limit raksasa/negatif, status invalid memicu error Prisma |

## 3. Keputusan bisnis yang diusulkan (perlu persetujuan)

1. **Lifecycle:** `DRAFT → APPROVED` atau `DRAFT → REVISION → DRAFT (edit) → APPROVED`.
   RAB `APPROVED` terkunci: tidak bisa diedit/dihapus; perubahan membuat RAB
   revisi baru untuk kegiatan yang sama (judul sama + penanda revisi),
   RAB lama tetap tersimpan sebagai histori.
2. **Hak akses:** baca = semua role login kecuali DONATUR.
   Buat/edit/hapus DRAFT = `SUPER_ADMIN`, `ADMIN`, `OPERATOR`.
   Approve/minta revisi = `SUPER_ADMIN`, `ADMIN` (bukan pembuatnya sendiri
   bila memungkinkan dicatat). `BENDAHARA` read-only (keuangan membaca RAB,
   tidak menyusun). Hapus hanya DRAFT yang belum dirujuk proposal.
3. **Perhitungan di server:** `jumlah` dan `total` selalu dihitung server dari
   volume × hargaSatuan (Decimal, pembulatan 2 desimal); nilai kiriman klien
   diabaikan. Volume > 0, hargaSatuan ≥ 0, minimal 1 item.
4. **kodeRab:** `RAB-<kodeKegiatan>-<urutan>` mis. `RAB-PB0031-01`,
   dihitung server dalam transaksi; unik.
5. **Keterkaitan target dana:** total RAB APPROVED terbaru menjadi acuan
   target dana kegiatan? Usulan: TIDAK otomatis mengubah `targetDana`
   (target adalah keputusan penggalangan), tetapi UI menampilkan selisih
   total RAB vs target dana agar admin sadar bila tidak selaras.
   ← keputusan Abdullah dibutuhkan.
6. **Ekspor:** detail RAB bisa dicetak/ekspor PDF dan Excel memakai library
   yang sudah ada (jspdf, xlsx), format tabel per kategori + total.
7. **UI:** daftar dengan filter kegiatan/status + pencarian judul/kode;
   form item dinamis (tambah/hapus baris, subtotal per kategori dan total
   live); detail menampilkan tabel per kategori, status, aksi sesuai role
   dan status; konfirmasi untuk approve/revisi/hapus; alasan revisi wajib
   dan tersimpan (perlu kolom `catatanRevisi`? usulan: tambah kolom nullable
   + `reviewedBy`/`reviewedAt` meniru proposal).

## 4. Perubahan yang direncanakan

### Prisma
- Tambah `catatanRevisi String?`, `reviewedBy String?`, `reviewedAt DateTime?`
  pada `Rab` (additive). Migration mengikuti pola baseline yang ada;
  jangan reset database.

### API
- Zod schema bersama untuk create/update item; hitung jumlah/total server-side.
- Cek role per aksi; transisi status tervalidasi (409 bila tidak sah).
- PUT item dalam `$transaction` (delete+create+update total atomik).
- DELETE hanya DRAFT tanpa referensi proposal (409 bila dirujuk/approved).
- Pagination dibatasi (limit maks 100), status/kategori divalidasi enum,
  error generik ke klien, detail hanya di log server.
- `POST /api/rab/[id]/revisi` membuat salinan DRAFT dari RAB APPROVED/REVISION.

### UI
- Rapikan daftar, form new/edit (halaman edit belum ada? detail dipakai
  untuk edit — verifikasi saat implementasi), detail + ekspor.
- Perbaiki lint react-hooks pada halaman RAB (bagian dari 18 error tersisa).

### Test
- Suite E2E `test:rab` meniru pola proposal: auth 401, role 403,
  perhitungan server, transisi, kunci approved, revisi, delete guard,
  kodeRab unik. Masuk ke `test:all` dan CI.

## 5. Acceptance criteria

- Tamu 401; DONATUR/BENDAHARA tidak bisa mutasi (403).
- Jumlah/total selalu = volume × hargaSatuan hasil hitung server,
  walau klien mengirim jumlah salah.
- RAB APPROVED tidak bisa diedit/dihapus; revisi menghasilkan RAB baru.
- Edit item atomik; kegagalan tidak menghilangkan item lama.
- Ekspor PDF/Excel sesuai data detail; tidak ada tombol mati.
- tsc bersih, lint halaman RAB bersih, test rab hijau di test DB terisolasi.

## 6. Di luar cakupan menu ini

- Perubahan target dana otomatis, persetujuan berjenjang multi-level,
  template RAB, dan harga satuan master — dicatat sebagai ide lanjutan.
