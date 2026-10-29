# Modul 4 — Data Kegiatan (CRUD, pencarian, filter, detail, status, pengarsipan)

Status: Diimplementasikan
Tanggal audit: 2026-10-29
Commit terkait: `feat(kegiatan): ...`

---

## 1. Tujuan

Memperbaiki dan melengkapi modul Data Kegiatan: otorisasi server yang benar,
validasi server (zod), pembuatan kode/slug tahan-race, pencarian & filter
(status/jenis/lokasi/tanggal) dengan pagination, detail ber-elasi yang efisien,
serta arsip (soft delete) lengkap dengan pemulihan.

## 2. Ringkasan audit (semua direproduksi live)

| # | Temuan | Bukti reproduksi | Severity |
|---|--------|------------------|----------|
| D1 | `PUT`/`DELETE /api/kegiatan/[id]` **tanpa cek role** — hanya `session?.user`. Operator/DONATUR bisa mengubah & mengarsipkan kegiatan (padahal `POST` minta SUPER_ADMIN/ADMIN) | login `operator@example.com` → `PUT` → **200**, lokasi berubah | Tinggi |
| D2 | `jenisKegiatan` tak divalidasi, dan `JENIS_KEGIATAN` di `src/lib/constants.ts` (KEAGAMAAN/PENDIDIKAN/…) **tidak cocok** enum Prisma `JenisKegiatan` (PIPANISASI/SUMUR/AIR_BERSIH/SOSIAL) — form New wajib memilih nilai yang membuat server gagal | `POST {jenisKegiatan:"KEAGAMAAN"}` → **500** `PrismaClientValidationError` | Tinggi |
| D3 | `GET` list/detail **tanpa auth** — anonim menerima seluruh daftar termasuk `creator.email` (padahal halaman publik memakai `/api/public/kegiatan` terpisah) | `curl /api/kegiatan` tanpa cookie → **200** | Tinggi |
| D4 | `sortBy` dikirim mentah ke `orderBy` (injection field); `page`/`limit` tak divalidasi (NaN/negatif/besar) | `?sortBy=id)%20--` → **500** + stack trace | Sedang |
| D5 | `status` (POST/PUT) tak divalidasi enum | `PUT {status:"AKTIF"}` → **500** | Sedang |
| D6 | `tanggalSelesai < tanggalMulai` diterima | `POST` mulai 10 Jun, selesai 1 Jun → **201** | Sedang |
| D7 | Slug dibuat dengan pola check-then-create (race) dan kode `KG-<6 digit waktu>` tanpa mekanisme unik-ulang | 4 `POST` paralel nama sama → **2 dari 4 gagal 500 (P2002)** | Sedang |
| D8 | `GET` detail meng-include 7 relasi tanpa `take` — over-fetch bila kegiatan besar (donasi/pengeluaran tak terbatas) | baca kode | Sedang |
| D9 | Semua handler membalas `error: String(error)` — stack trace internal (path chunk server) bocor ke client | respons 500 pada D2/D4 memuat paruh kode server | Sedang |
| D10 | `PUT` mengganti `slug` saat nama berubah → URL publik `/proyek/[slug]` lama mati (slug tidak stabil) | baca kode | Rendah |
| D11 | Arsip adalah jalan satu arah: halaman `/arsip` hanya menampilkan, tanpa pemulihan | baca `arsip/page.tsx` | Rendah |
| D12 | Angka (`parseFloat("abc")` → NaN) dan query filter enum tak valid → 500 | baca kode | Rendah |

Bukan temuan tapi kunci desain: **seluruh 7 relasi memakai `onDelete: Cascade`** —
hard delete kegiatan akan menghapus seluruh transaksi/laporan; karena itu modul
ini hanya menyediakan **arsip (soft delete)**, hard delete sengaja tidak dibuat.

## 3. Keputusan desain

### 3.1 Pengguna & permission

| Aksi | Izin | Dasar |
|---|---|---|
| `GET` list & detail | wajib **session** (401 tamu) | Menutup D3; halaman publik memakai `/api/public/kegiatan` (tidak disentuh) |
| `POST`, `PUT`, `DELETE` (arsip), pemulihan | **SUPER_ADMIN / ADMIN** (403 lainnya) | Konsisten dengan gate `POST` yang sudah ada; role lain (BENDAHARA/OPERATOR/DONATUR) hanya membaca |
| `createdBy` | dari `session.user.id` (sudah benar, dipertahankan) | Tidak pernah dari payload client |

### 3.2 Validasi server (zod, mengikuti pola `registerSchema` modul auth)

- `namaKegiatan`: string terpotong, 1–200 karakter (wajib).
- `jenisKegiatan`: **enum Prisma** `JenisKegiatan` (memperbaiki D2).
- `status` (opsional): enum `StatusKegiatan` (memperbaiki D5).
- `tanggalMulai`/`tanggalSelesai`: `YYYY-MM-DD` valid atau kosong/null;
  **`tanggalSelesai ≥ tanggalMulai`** bila keduanya ada (memperbaiki D6) → 400.
- Angka (`targetDana`, `panjangPipa`, …): bilangan finit ≥ 0 atau kosong;
  `latitude` −90…90, `longitude` −180…180 (memperbaiki D12).
- Query list: `page` 1…10000, `limit` 1…100 (fallback 10), `sortBy` dari
  **whitelist** (`createdAt|namaKegiatan|tanggalMulai|targetDana`), `sortOrder`
  `asc|desc`, filter `status`/`jenisKegiatan` divalidasi enum (memperbaiki D4/D12).
- Kegagalan validasi → **400** berpesan jelas; error server → pesan generik +
  `console.error` (memperbaiki D9).

### 3.3 Kode & slug unik tahan-race (memperbaiki D7, D10)

- Slug dibuat **sekali saat create** dari `slugify(nama)`; bila hasilnya kosong
  (nama hanya simbol) dipakai fallback `kegiatan`. **Stabil** — `PUT` tidak
  pernah mengubah `slug`/`kodeKegiatan` sehingga URL publik `/proyek/[slug]`
  tidak mati (D10).
- Unique constraint dibiarkan menjadi penjaga akhir: bila `P2002` (tabrakan
  slug/kode karena dua create serentak), server **mengulang dengan suffix
  acak** sampai 5 kali — tanpa pola check-then-create (D7).
- `kodeKegiatan` tetap format `KG-<6 digit>`; keunikan dijamin retry P2002.

### 3.4 Status, arsip, dan pemulihan

- Transisi status: divalidasi **enum** saja. Mesin transisi ketat (mis. DRAFT
  tidak boleh langsung SELESAI) adalah keputusan bisnis yang belum tersedia di
  repository — **di luar cakupan**, dicatat di §10.
- `DELETE` = **arsip** (soft), dipertahankan; **hard delete tidak tersedia**
  karena `onDelete: Cascade` akan menghapus transaksi (kebijakan: kegiatan
  berelasi tidak pernah terhapus sembarang).
- Pemulihan (D11): halaman `/arsip` mendapat tombol **Pulihkan** → `PUT`
  `{status: <pilihan non-ARSIP>}`. Karena skema tidak menyimpan "status
  sebelum arsip", status tujuan dipilih eksplisit oleh admin (tanpa asumsi).

### 3.5 Pencarian, filter, sort, pagination

- Pencarian: `namaKegiatan` / `kodeKegiatan` / `lokasi` (contains, case-insensitive) — dipertahankan.
- Filter baru: `jenisKegiatan` (enum), `lokasi` (contains), tanggal `dari`/`sampai` pada **`createdAt`** (kolom selalu terisi; deterministik).
- **Daftar aktif mengecualikan `ARSIP`** secara default (arsip punya halaman
  sendiri); `status=ARSIP` yang eksplisit tetap menampilkan arsip (dipakai
  halaman `/arsip`).
- Pagination `page`/`limit` aman; `total`/`totalPages` dari `count` — query
  agregat, tanpa N+1.

### 3.6 Detail efisien

- Relasi transaksi (`donasis`, `pengeluarans`, `agendas`, `dokumentasis`,
  `laporans`) dibatasi **10 entri terbaru** + `_count` total (memperbaiki D8);
  daftar lengkap tetap tersedia di modul masing-masing.
- `creator` dihapus dari list & detail (tidak dirender UI — mencegah
  over-fetch & kebocoran email).

### 3.7 UI

- List (`kegiatan/page.tsx`): + filter jenis/lokasi/tanggal, opsi "Arsip"
  dihapus dari dropdown status (arsip = halaman terpisah), semua state
  loading/empty/error tetap (pola lama dipertahankan).
- `new`/`edit`: `JENIS_KEGIATAN` di `constants.ts` **diperbaiki menjadi cocok
  enum Prisma** (perbaikan root-cause D2; konsumen hanya modul ini);
  `edit` menambah refine tanggal di zod klien; pesan 400 server ditampilkan.
- Arsip (`arsip/page.tsx`): + tombol Pulihkan dengan dialog pemilihan status.

## 4. Route & komponen

| Layer | File | Perubahan |
|---|---|---|
| Route Handler | `src/app/api/kegiatan/route.ts` | auth GET, zod query, whitelist sort, exclude ARSIP default, filter baru, tanpa `String(error)` |
| Route Handler | `src/app/api/kegiatan/[id]/route.ts` | gate role, zod patch, tanggal berurutan, slug/kode stabil + retry P2002, relasi ber-limit, tanpa `String(error)` |
| Halaman | `src/app/(dashboard)/kegiatan/page.tsx` | filter jenis/lokasi/tanggal; hapus opsi ARSIP |
| Halaman | `src/app/(dashboard)/kegiatan/new/page.tsx` | opsi jenis enum asli (via constants) |
| Halaman | `src/app/(dashboard)/kegiatan/[id]/edit/page.tsx` | refine tanggal; opsi enum |
| Halaman | `src/app/(dashboard)/arsip/page.tsx` | tombol Pulihkan + dialog |
| Konstanta | `src/lib/constants.ts` | `JENIS_KEGIATAN` disamakan dengan enum Prisma |
| Test | `tests/kegiatan.test.ts` | baru |

Tidak ada perubahan skema Prisma/migration (database tidak dikelola Prisma
Migrate — konsisten dengan kondisi awal).

## 5. Model & relasi (tidak berubah)

`Kegiatan` ↔ `Proposal`, `Rab`, `Donasi`, `Pengeluaran`, `Agenda`,
`Dokumentasi`, `Laporan` — semuanya `onDelete: Cascade` (alasan arsip-only).

## 6. Kondisi error

| Kondisi | Respons |
|---|---|
| Tamu GET/POST/PUT/DELETE | 401 |
| Role bukan ADMIN/SUPER_ADMIN untuk tulis | 403 |
| Validasi gagal (nama/jenis/status/tanggal/angka) | 400 + pesan jelas |
| ID tidak ada | 404 |
| Tabrakan slug/kode (race) | diulang otomatis (≤5×) → 201 |
| Error tak terduga | 500 generik + log server |

## 7. Kriteria penerimaan

- [x] Tidak ada tulis data tanpa role ADMIN/SUPER_ADMIN (uji operator 403).
- [x] Seluruh input divalidasi di server (zod), termasuk enum & urutan tanggal.
- [x] Slug/kode unik tahan-race (uji 4 create paralel → semua 201, slug/kode beda).
- [x] Slug stabil setelah dibuat (PUT nama baru tidak mengubah slug).
- [x] Kegiatan berelasi tidak terhapus: DELETE = arsip, relasi tetap utuh.
- [x] Pemulihan arsip berfungsi (admin) & ditolak (operator).
- [x] List: pencarian, filter status/jenis/lokasi/tanggal, sort whitelist, pagination; ARSIP tersembunyi dari daftar aktif.
- [x] Tanpa `String(error)`; tanpa N+1; relasi detail ber-limit.
- [x] `tsc`/`lint`/`build`/`prisma validate` tidak rusak; regresi modul lain lulus.

## 8. Matriks pengujian

| # | Skenario | Tipe | Status |
|---|---|---|---|
| T1 | Tamu: GET list/detail 401, POST/PUT/DELETE 401 | otomatis | ✅ |
| T2 | Operator: POST/PUT/DELETE 403; admin 200/201 | otomatis | ✅ |
| T3 | Create sukses: kode/slug tergenerate, DRAFT default, `createdBy` = sesi admin | otomatis | ✅ |
| T4 | Validasi: nama kosong, jenis invalid, status invalid, tanggal terbalik, angka negatif → 400 | otomatis | ✅ |
| T5 | Unik: dua create nama sama → slug beda; 4 create paralel → semua sukses, slug/kode unik | otomatis | ✅ |
| T6 | Slug stabil: PUT mengganti nama → slug & kode tidak berubah | otomatis | ✅ |
| T7 | List: search, filter status/jenis/lokasi/tanggal, sort (whitelist + injection diabaikan), pagination | otomatis | ✅ |
| T8 | ARSIP tersembunyi dari list aktif, muncul dengan `status=ARSIP` | otomatis | ✅ |
| T9 | Arsip mempertahankan relasi: kegiatan berdonasi → DELETE → ARSIP, donasi tetap ada | otomatis | ✅ |
| T10 | Pemulihan: admin restore → status tujuan; operator → 403 | otomatis | ✅ |
| T11 | Detail: 404 id asing; relasi ber-limit 10 + `_count` | otomatis | ✅ |
| T12 | Regresi `test:auth` & `test:dashboard` lulus; lint/tsc/build/prisma validate | otomatis | ✅ |
| T13 | Browser manual: list filter di desktop & 320px, dialog arsip/pulihkan | manual | ⚠️ belum |

## 9. Risiko

1. **Perilaku PUT berubah**: slug tidak lagi mengikuti nama (stabilitas URL
   publik). Nama tetap bisa diubah; tampilan judul memakai `namaKegiatan`.
2. **Daftar aktif tak lagi menampilkan ARSIP** — sengaja (halaman `/arsip`
   tersedia); `status=ARSIP` tetap bisa dipakai lewat API.
3. `JENIS_KEGIATAN` constants kini = enum Prisma; nilai lama (KEAGAMAAN, dll)
   tidak lagi valid — form tidak pernah berhasil menyimpan nilai lama (D2),
   jadi tidak ada data existing yang terdampak.
4. Pemulihan arsip memilih status tujuan tanpa riwayat status sebelumnya
   (skema tidak menyimpannya) — admin memilih eksplisit.

## 10. Di luar cakupan

- Mesin transisi status ketat (butuh kebuthan bisnis yang belum ada).
- Hard delete kegiatan (sengaja tidak dibuat; `onDelete: Cascade`).
- Kolom `statusSebelumArsip` di skema (butuh migration; pemulihan manual dipilih).
- `STATUS_DONASI`/`STATUS_PENGELUARAN` di `constants.ts` yang juga tidak cocok
  enum — milik modul donasi/pengeluaran, dicatat saja.
- Halaman detail kegiatan (tampilan tab) — fungsional, hanya terpengaruh
  limit 10 entri/tab transaksi.
