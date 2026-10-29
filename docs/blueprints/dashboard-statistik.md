# Modul 3 — Dashboard Admin & Widget Statistik

Status: Diimplementasikan
Tanggal audit: 2026-10-29
Commit terkait: `feat(dashboard): ...`

---

## 1. Tujuan

Mengubah halaman Dashboard dari **data hardcoded** menjadi tampilan yang
diambil dari database lewat query agregasi yang efisien, dengan filter periode
yang konsisten antara kartu dan grafik, state loading/empty/error, serta format
Rupiah/tanggal Indonesia.

## 2. Ringkasan audit (temuan, direproduksi)

| # | Temuan | Bukti | Severity |
|---|--------|-------|----------|
| D1 | `dashboard/page.tsx` 100% hardcoded: `stats` (24 kegiatan, Rp 125jt, 156 donatur…), `monthlyData`, `statusData`, `recentKegiatan`, `recentDonasi` — tidak ada `fetch` sama sekali | kode halaman; DB: **4** kegiatan, **8** donatur, donasi VERIFIED **Rp 74.650.000** | Tinggi |
| D2 | `/api/dashboard/stats` ada dan berfungsi, tetapi **tidak pernah dipanggil** UI (`grep dashboard/stats src/` → nol); punya kebocoran `error: String(error)` pada 500 | grep + baca kode | Tinggi |
| D3 | Tidak ada filter periode; bulan tanpa transaksi hilang dari grafik (hasil `GROUP BY` SQL tanpa fill nol) | baca route | Sedang |
| D4 | Risiko timezone/batas tanggal: pola saudara `new Date('YYYY-MM-DD')` = tengah malam **UTC** = 07:00 WIB → transaksi 00:00–07:00 WIB di hari mulai hilang; `lte` pada tanggal akhir mengeluarkan **seluruh hari terakhir**; bucketing `TO_CHAR(tanggal,'YYYY-MM')` memakai bulan **UTC** (transaksi 1 Okt 05:00 WIB masuk September) | sistem `Asia/Jakarta (+0700)`, baca kode | Sedang |
| D5 | Label status di UI tidak cocok enum: halaman memakai `AKTIF`/`DIBATALKAN`/`Dikonfirmasi`/`Menunggu`; enum asli `StatusKegiatan` = DRAFT/PROPOSAL/PENGGALANGAN_DANA/PELAKSANAAN/SELESAI/LAPORAN/ARSIP, `StatusDonasi/Pengeluaran` = PENDING/VERIFIED/REJECTED | `prisma/schema.prisma` | Sedang |
| D6 | Kartu "Titik Pipanisasi" menampilkan `sum(panjangPipa)` (satuan meter) — bukan jumlah titik | schema `panjangPipa Decimal(10,2)` | Rendah |
| D7 | Tidak ada skeleton/empty/error state untuk data dashboard; tidak ada test sama sekali untuk dashboard | `find loading.tsx/error.tsx` → nol; `tests/` hanya auth | Sedang |

**Konvensi modul keuangan (dipertahankan):** laporan keuangan memakai
`status: 'VERIFIED'` saja (`src/app/api/laporan/keuangan/[kegiatanId]/route.ts`);
`PENDING`/`REJECTED` tidak ikut dihitung. Route stats lama sudah benar memakai
`VERIFIED` — dipertahankan dan diverifikasi test.

## 3. Keputusan desain

### 3.1 Rumus bisnis per angka

| Kartu/Widget | Rumus | Cakupan |
|---|---|---|
| Total Kegiatan | `count(Kegiatan where status ≠ ARSIP)` | **Global** |
| Kegiatan Aktif | `count(status ∈ [PROPOSAL, PENGGALANGAN_DANA, PELAKSANAAN])` | **Global** |
| Total Donasi | `sum(Donasi.nominal where status = VERIFIED)` | **Periode** (`tanggal`) |
| Total Pengeluaran | `sum(Pengeluaran.nominal where status = VERIFIED)` | **Periode** (`tanggal`) |
| Total Saldo | `Total Donasi − Total Pengeluaran` pada periode yang sama | **Periode** |
| Total Donatur | `count(Donatur)` | **Global** |
| Penerima Manfaat | `sum(Kegiatan.jumlahPenerimaManfaat where status = SELESAI)` (rumus lama dipertahankan) | **Global** |
| Panjang Pipa (m) | `sum(Kegiatan.panjangPipa where status = SELESAI)` — kartu **diganti nama** dari "Titik Pipanisasi" karena nilainya meter, bukan titik (D6) | **Global** |
| Grafik batang | `sum` donasi & pengeluaran VERIFIED per bulan **WIB**, diisi nol untuk bulan kosong | **Periode** |
| Grafik pie | `groupBy Kegiatan.status` (≠ ARSIP) | **Global** |
| Kegiatan Terbaru | 5 `Kegiatan` terbaru (`createdAt DESC`), kolom selektif | Global (daftar "terbaru") |
| Donasi Terbaru | 5 `Donasi` terbaru, kolom selektif + nama kegiatan/donatur | Global (daftar "terbaru") |

Kartu global diberi subtitle "Semua waktu"; kartu periode diberi subtitle rentang
tanggal aktif, sehingga angka global vs periode tidak tertukar.

### 3.2 Filter periode & timezone

- Parameter API: `dari` & `sampai` (`YYYY-MM-DD`, opsional) — divalidasi zod-like
  manual di server: format wajib, `dari ≤ sampai` (salah → **400** dengan pesan
  jelas; ini perilaku "periode tidak valid").
- Batas hari dalam **WIB (UTC+7)** tanpa library baru:
  - mulai inklusif: `new Date(dari + 'T00:00:00+07:00')`
  - akhir **eksklusif** hari berikutnya (`sampai + 1 hari`), sehingga transaksi
    pukul 23:59 WIB di hari `sampai` tetap ikut (mencegah hilangnya data — D4).
- Bucket bulan di SQL: `TO_CHAR((t."tanggal" AT TIME ZONE 'UTC') AT TIME ZONE
  'Asia/Jakarta', 'YYYY-MM')` → bulan sesuai kalender WIB (D4).
- Server membuat daftar bulan penuh dari bulan `dari` s/d bulan `sampai`
  (default: 12 bulan terakhir) lalu **mengisi nol** bulan tanpa transaksi.
  Dibatasi maksimal 60 bulan per respons.
- Preset UI (menghitung `dari`/`sampai` di sisi klien memakai kalender WIB):
  "Bulan ini", "3 bulan terakhir", "12 bulan terakhir" (default), "Tahun ini",
  "Semua waktu" (tanpa parameter).

### 3.3 Pengguna & permission

- Endpoint wajib session (`401` untuk tamu) — konsisten dengan
  `GET /api/donasi` dan `GET /api/pengeluaran` yang terbuka-baca untuk semua
  user login tanpa gate role (gate role hanya di **POST**). Dashboard tidak
  memperkenalkan pembatasan baru; halaman dilindungi `src/proxy.ts`.
- Angka keuangan mengikuti aturan baca modul keuangan (semua role login boleh
  melihat ringkasan; mutasi tetap terpisah).

### 3.4 Sumber data & N+1

Satu panggilan `GET /api/dashboard/stats` dengan `Promise.all`:

- `kegiatan.count` ×2, `kegiatan.groupBy` (pie), `kegiatan.findMany` (terbaru)
- `donasi.aggregate`, `pengeluaran.aggregate`
- `donasi.count/aggregate` (periode), `pengeluaran.count/aggregate` (periode)
- `donatur.count`
- 2× `prisma.$queryRaw` bucket bulanan (donasi & pengeluaran) dengan parameter
  tanggal terikat (prepared statement Prisma)
- `donasi.findMany` (terbaru, `include` kolom selektif)

Semua dalam satu request, tanpa query per baris (tanpa N+1).

### 3.5 Kondisi database kosong / tanpa transaksi

- Semua agregat `null` → dinormalkan `0` (Prisma `_sum` = null saat kosong).
- Grafik menampilkan bilah nol (atau empty-state caption bila total masuk+keluar
  = 0 pada periode: "Tidak ada transaksi pada periode ini.").
- Daftar kosong: "Belum ada kegiatan/donasi".

## 4. Route & komponen

| Layer | File | Keterangan |
|---|---|---|
| Route Handler | `src/app/api/dashboard/stats/route.ts` | DITULIS ULANG: +`dari`/`sampai`, zero-fill bulan, WIB bucket, daftar terbaru, hapus `String(error)` |
| Halaman | `src/app/(dashboard)/dashboard/page.tsx` | DITULIS ULANG: fetch API, skeleton, error+retry, empty state, preset periode |
| Test | `tests/dashboard.test.ts` | Baru |
| Script | `package.json` → `test:dashboard` | Baru |

Komponen UI yang dipakai ulang (tanpa paket baru): `Card`, `Table`, `Badge`,
`Skeleton`, `Button`, `recharts` (sudah terpasang), `formatRupiah`,
`formatDate`.

## 5. Aturan validasi

| Input | Aturan |
|---|---|
| `dari` | opsional, format `YYYY-MM-DD` ketat, harus tanggal valid |
| `sampai` | opsional, format sama; `dari ≤ sampai` bila keduanya ada |
| Tamu | `401` |
| Body | tidak ada (GET) |

## 6. State UI

- **Loading**: skeleton kartu + skeleton chart (bukan layout kosong).
- **Error**: panel pesan + tombol "Coba lagi" (fetch ulang).
- **Empty**: caption pada grafik + baris "Belum ada …" pada tabel.
- **Success**: kartu, grafik, tabel terisi; Rupiah `formatRupiah`, tanggal
  `formatDate` (id-ID).
- **401**: redirect `/auth/login` (pola halaman settings).
- Mobile 320px: nilai Rupiah `text-sm sm:text-lg` + `tabular-nums` +
  `break-words`/`truncate` agar tidak overflow.

## 7. Kriteria penerimaan

- [x] Tidak ada angka hardcoded di halaman dashboard.
- [x] Kartu keuangan = hanya transaksi `VERIFIED`; `PENDING`/`REJECTED` tidak
      ikut (diverifikasi test factory).
- [x] Filter periode memengaruhi kartu keuangan + grafik batang konsisten
      (rentang sama, bucket bulan sama).
- [x] Batas hari inklusif dua sisi dalam WIB (uji 00:30 WIB hari mulai &
      23:30 WIB hari akhir tetap masuk).
- [x] Bulan tanpa transaksi tampil dengan nilai 0.
- [x] Periode tidak valid → 400 dengan pesan jelas.
- [x] DB kosong/tanpa transaksi → angka 0 + empty state, bukan crash.
- [x] Semua role login melihat data; tamu 401.
- [x] Tidak ada N+1: satu request stats untuk seluruh widget.
- [x] `tsc`/`lint`/`build`/`prisma validate` tidak rusak.

## 8. Matriks pengujian

| # | Skenario | Tipe | Status |
|---|---|---|---|
| T1 | Tamu → `401` | otomatis | ✅ |
| T2 | Login → 200, bentuk respons lengkap (kartu, grafik, daftar) | otomatis | ✅ |
| T3 | Hanya `VERIFIED` yang dihitung (factory PENDING/REJECTED dikecualikan) | otomatis | ✅ |
| T4 | Rentang tanggal: batas 00:30 WIB & 23:30 WIB tetap ikut (anti data-hilang) | otomatis | ✅ |
| T5 | Bulan tanpa transaksi → bucket 0 | otomatis | ✅ |
| T6 | Periode tidak valid (`bukan-tanggal`, `dari > sampai`) → 400 | otomatis | ✅ |
| T7 | Rentang tanpa transaksi → total 0, `success: true` | otomatis | ✅ |
| T8 | Saldo periode = donasi − pengeluaran periode | otomatis | ✅ |
| T9 | Kegiatan/donasi buatan muncul di daftar terbaru & hitung global naik | otomatis | ✅ |
| T10 | Role berbeda (operator) → 200 dengan data sama | otomatis | ✅ |
| T11 | Regresi `npm run test:auth` tetap lulus | otomatis | ✅ |
| T12 | Lint/tsc/build/prisma validate | otomatis | ✅ |
| T13 | Browser manual: tampilan desktop & 320px, chart tidak overflow, skeleton/empty/error | manual | ⚠️ belum |

## 9. Risiko

1. **Zona waktu dikunci WIB (UTC+7)** — sesuai target aplikasi (Indonesia, tanpa
   DST). Bila kelak mendukung zona lain, konstanta `+07:00`/`Asia/Jakarta` harus
   dipindah ke konfigurasi.
2. Rentang "Semua waktu" dibatasi maksimal 60 bulan per respons grafik
   (payload tetap kecil); kartu tetap menghitung seluruh waktu.
3. Rumus "Penerima Manfaat"/"Panjang Pipa" hanya `status = SELESAI` (rumus lama
   dipertahankan; saat tidak ada kegiatan selesai → 0, sesuai rumus).
4. Data test dibuat dengan identitas unik per-run dan **dihapus setelah test**
   (cascade `donasi/pengeluaran` mengikuti hapus kegiatan); tidak menyentuh data
   seed.

## 10. Di luar cakupan

- Filter per-kegiatan di dashboard (angka per-kegiatan sudah ada di
  `GET /api/laporan/keuangan/[kegiatanId]`).
- Perubahan rumus modul laporan/keuangan lain.
- Komponen chart reusable (dipakai 1 halaman, belum perlu abstraksi).
