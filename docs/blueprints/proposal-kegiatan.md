# Blueprint Modul Proposal Kegiatan

## 1. Audit keadaan awal

- Aplikasi memakai Next.js 16.3.5 App Router, React 19.2.8, TypeScript 5.9.3, Prisma 5.22.0, Auth.js v5 beta, RHF 7, dan Zod 4.
- Route yang ada: `GET/POST /api/proposal`, `GET/PUT/DELETE /api/proposal/[id]`; UI daftar dan detail ada di `/(dashboard)/proposal` serta `[id]`. Tautan tambah proposal mengarah ke `/proposal/new`, tetapi file halaman form belum ada.
- `Proposal` sudah memiliki `kegiatanId`, `judul`, `isi`, satu `fileUrl`, status `DRAFT | SUBMITTED | APPROVED | REJECTED`, waktu submit/review dan reviewer. Relasi kegiatan adalah many-to-one: satu kegiatan dapat memiliki banyak baris Proposal. Proposal belum berelasi langsung dengan RAB; RAB terhubung ke kegiatan dan dapat dibaca sebagai daftar anggaran proposal.
- `Laporan` tidak mengacu ke Proposal dan endpoint/halaman laporan saat ini menghasilkan ringkasan dari transaksi kegiatan, bukan dari proposal. Tidak ada relasi versi proposal yang saat ini dipakai laporan.
- `/api/upload` hanya mensyaratkan login, membolehkan PDF berdasarkan MIME yang dikirim klien, lalu menyimpan di `public/uploads`; file menjadi publik dan tidak ada otorisasi unduh khusus Proposal. Jangan gunakan jalur generik tersebut untuk dokumen proposal.
- Nilai `fileUrl` Proposal yang sudah tersimpan sebagai URL `/uploads/...` tidak otomatis menjadi kunci private storage baru. Database development yang diaudit memiliki 3 proposal dan 0 lampiran, tetapi lingkungan lain harus memindahkan lampiran lama dengan job migrasi berotorisasi sebelum mengandalkan endpoint unduh privat.
- Ekspor tersedia lewat `jspdf`/`jspdf-autotable`, tetapi `exportToPDF` hanya tabel generik; belum ada export/cetak proposal khusus.
- Prisma `migrate status` menyatakan database lokal tidak dikelola Prisma Migrate (belum ada migrasi); tidak boleh reset/baseline database sebagai bagian pekerjaan ini.

## 2. Temuan yang direproduksi

| Temuan | Reproduksi | Aktual | Harapan/akar masalah |
|---|---|---|---|
| Baca Proposal tanpa login | `GET /api/proposal` tanpa cookie | 200, mengembalikan isi proposal | Harus mensyaratkan sesi; route tidak memanggil `auth()` |
| Form tambah hilang | Buka `/proposal/new` | Tidak ada modul halaman form pada tree App Router | Link “Tambah Proposal” harus menuju form nyata |
| Perubahan status tanpa batas role/mesin status | `PUT /api/proposal/[id]` menerima status dari sesi apa pun | Body langsung diteruskan ke Prisma; user biasa dapat menyetujui/menolak atau mengubah status | Validasi transition dan role hanya di server |
| Hapus proposal bersejarah | `DELETE /api/proposal/[id]` pada record | Hard delete | Revisi/approval harus menyimpan histori; record approved tidak dihapus |
| PDF dapat diakses publik | upload PDF melalui `/api/upload`, URL `/uploads/...` | berkas berada pada direktori public | URL publik tidak cocok untuk lampiran proposal; perlu endpoint download terautentikasi |
| Kegagalan bocor detail | kirim input invalid / picu error Prisma | handler mereturn `String(error)` | Respons perlu error generik, detail hanya di log server |
| Laporan tidak memakai proposal | inspeksi schema dan API laporan | hanya ada `kegiatanId`; tidak ada `proposalId` atau query Proposal | Tidak mengubah Laporan: saat ini sumber data laporan adalah transaksi kegiatan. Jika kelak laporan memuat data proposal, harus meminta versi secara eksplisit; tidak mengambil proposal “terbaru” secara implisit.

## 3. Keputusan bisnis dan data

1. **Satu kegiatan boleh mempunyai banyak proposal/revisi.** Setiap versi disimpan sebagai baris immutable setelah dikirim untuk review; versi baru menunjuk versi asal melalui relasi self-reference dan menyimpan nomor versi. Unique `(kegiatanId, versi)` menjaga konsistensi.
2. **Lifecycle memakai enum yang ada:** `DRAFT → SUBMITTED → APPROVED | REJECTED`. `SUBMITTED` adalah tahap review. Revisi atas `APPROVED`/`REJECTED` membuat versi DRAFT baru; tidak mengedit atau menghapus versi lama. `PUBLISHED` tidak ditambahkan: proposal yang disetujui bukan berarti otomatis publik, dan repository belum memiliki publikasi proposal sebagai alur bisnis. Perlu keputusan terpisah bila publikasi publik dibutuhkan.
3. **Hak akses:** sesi wajib untuk seluruh endpoint privat. `SUPER_ADMIN`/`ADMIN` dapat membuat/mengubah/mengirim/revisi/menghapus hanya DRAFT; `OPERATOR` dapat menyusun DRAFT dan mengirim untuk review; hanya `SUPER_ADMIN`/`ADMIN` dapat menyetujui/menolak proposal `SUBMITTED`. `BENDAHARA` dan role lain read-only sesuai RBAC saat ini. Tidak ada hard delete atas proposal yang pernah SUBMITTED/APPROVED/REJECTED.
4. **Field:** kegiatan wajib, judul wajib, isi/narasi proposal wajib untuk submit, file PDF boleh dilampirkan (maksimum 10 MB), status dan metadata review dikelola server. RAB pilihan berasal hanya dari kegiatan yang sama; total dan item RAB ditampilkan dalam preview/PDF, tetapi snapshot anggaran disimpan dalam isi versi proposal saat submit agar perubahan RAB berikutnya tidak mengubah dokumen historis.
5. **File:** satu PDF per versi memakai `Proposal.fileUrl` sebagai kunci storage internal (bukan URL publik). Upload hanya PDF yang diverifikasi signature `%PDF-`, ekstensi `.pdf`, ukuran positif ≤10 MB; akses upload/unduh mengikuti sesi dan relasi proposal. Penyimpanan lokal di luar `public/` di belakang interface storage agar dapat diganti S3-compatible. Penggantian lampiran hanya saat DRAFT.
6. **PDF/print:** preview detail memuat judul, kode/nama kegiatan, lokasi/periode, isi, nomor/tanggal versi dan RAB terpilih. Export/cetak memakai `jspdf` yang telah terpasang; angka rupiah diformat IDR. Export hanya untuk proposal yang dapat dibaca pemohon dan memakai snapshot versi itu.
7. **Laporan:** tidak ada dependensi proposal pada report yang ada; pertahankan laporan berbasis transaksi. Jika kebutuhan laporan proposal ditambahkan kelak, ia harus mengacu pada `proposalId` versi tertentu, bukan query versi terbaru. Tidak mengubah modul Laporan pada pekerjaan ini.

## 4. Perubahan yang direncanakan

### Prisma

- Tambah `versi Int @default(1)`, `revisiDariId String?`, dan relasi self-reference pada `Proposal`; constraint unique kegiatan+versi, indeks revisi. Schema additive; migration baru harus hanya menambah kolom/constraint yang aman. Karena DB lokal tidak di-baseline, validasi migration dan penerapannya memerlukan perhatian khusus; jangan menjalankan reset atau mengklaim deployment migration jika database menolak status.
- Tidak mengubah model Laporan/RAB. Relasi Proposal → Kegiatan tetap FK `kegiatanId`; RAB ditentukan dari kegiatan yang sama.

### Route handlers / layanan

- `GET/POST /api/proposal`: auth, filter/pagination tervalidasi; POST hanya membuat DRAFT, cek kegiatan dan RAB terkait.
- `GET/PUT/DELETE /api/proposal/[id]`: auth; GET detail selektif beserta kegiatan, versi asal/anak, dan RAB sesuai snapshot. PUT hanya edit field DRAFT atau transition tervalidasi; reject membutuhkan catatan alasan. DELETE hanya DRAFT tanpa riwayat.
- `POST /api/proposal/[id]/revisi`: membuat versi DRAFT baru dari versi final, transactional dengan penghitungan versi dan unique retry/konflik yang jelas.
- `POST /api/proposal/[id]/file` dan `GET /api/proposal/[id]/file`: upload/download privat, validasi isi dan otorisasi di server; penyimpanan lokal via adapter.
- Server validation Zod untuk field wajib, enum, referensi kegiatan/RAB, transisi, ukuran, MIME, ekstensi dan signature berkas.

### UI

- Tambah `/proposal/new` dan `/proposal/[id]/edit` untuk form controlled dengan RHF/Zod; daftar berbahasa Indonesia, server-filtered search/status, state loading/kosong/error.
- Detail menampilkan versi/histori, preview isi/RAB, status dan aksi sesuai role. Aksi status meminta konfirmasi; alasan penolakan wajib. Lampiran menggunakan endpoint privat, bukan href `fileUrl` langsung.
- Print/export PDF proposal dengan snapshot versi yang dipilih.

## 5. Acceptance criteria

- Semua baca dan mutasi proposal membutuhkan sesi; role dan transition divalidasi server.
- Proposal selalu terkait kegiatan yang dipilih; RAB dari kegiatan lain ditolak.
- Field wajib/enum/tanggal/angka/file divalidasi di server.
- Submit hanya DRAFT, review hanya SUBMITTED, revisi final menghasilkan versi baru tanpa mengubah versi approved/rejected, delete tidak menghapus histori.
- PDF invalid/terlalu besar/ekstensi atau signature salah ditolak; lampiran tidak dapat diambil tanpa sesi/akses yang sesuai.
- Preview dan PDF memakai versi tertentu dan data snapshot proposal; tidak berubah jika RAB setelahnya diedit.
- Semua state UI memiliki respons berhasil/gagal yang nyata; link tambah/edit/download/print tidak dead-end.
- Route/API test, test typecheck/build, schema validation dan pemeriksaan migrasi dilaporkan tanpa menyembunyikan kegagalan.

## 6. Risiko dan matriks test

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| P01 | Tamu GET daftar/detail/file, POST/PUT/DELETE | 401 |
| P02 | Role read-only membuat/mengubah/status | 403 |
| P03 | Buat draft dengan semua field valid | 201, terhubung ke kegiatan & versi 1 |
| P04 | Judul/isi/kegiatan kosong atau ID kegiatan invalid | 400/404 tanpa record parsial |
| P05 | RAB milik kegiatan lain direferensikan | 400 |
| P06 | Submit draft, review valid; transition dari status yang salah | sukses sesuai mesin / 409 atau 400 |
| P07 | Operator mencoba approve/reject; reviewer admin | 403 / berhasil dan audit reviewer tercatat |
| P08 | Revisi proposal approved | versi baru DRAFT; data/status versi lama tetap |
| P09 | Konflik pembuatan revisi paralel | nomor versi unik; tidak ada overwrite |
| P10 | Upload PDF valid, file non-PDF dengan MIME palsu, signature salah, 0 byte, >10 MB | valid tersimpan privat / sisanya 400 |
| P11 | Download tanpa sesi dan dengan sesi | 401 / byte PDF dan content-disposition aman |
| P12 | Hapus DRAFT vs versi SUBMITTED/APPROVED | draft diizinkan sesuai policy; histori terlindungi |
| P13 | Export/print versi historis setelah RAB berubah | output tetap memakai snapshot versi yang diminta |
| P14 | Daftar/detail pagination, empty/error/loading | state dan relasi sesuai |
| P15 | Cek laporan yang tidak merujuk Proposal | tetap berbasis transaksi; tidak memilih versi proposal secara implisit |

## 7. Pengujian audit

- Reproduksi awal dilakukan via HTTP terhadap server development: guest `GET /api/proposal` memberi 200 dan mengembalikan proposal seed; route file tambah tidak ditemukan sebagai file; endpoint generic upload menaruh URL di `public/uploads`; inspeksi route mengonfirmasi PUT menerima status tanpa pemeriksaan role/transition dan DELETE hard-delete.
- Test E2E yang ada mengikuti pola HTTP server nyata dan Prisma factory. Database pengujian terisolasi belum dikonfigurasi dalam repository; sebelum menjalankan test Proposal yang mengubah data, siapkan database test terpisah atau factory dengan cleanup yang aman dan jelas.
- Validasi rollout: migration SQL diuji pada clone struktur schema existing (tanpa data) di database `pipanisasi_bahagia_proposal_test`, kemudian migration ditandai applied di database test dan `migrate status` menyatakan up to date. `migrate deploy` langsung pada clone schema non-empty tanpa riwayat menghasilkan P3005. Database aplikasi utama tetap tidak dimodifikasi; deployment membutuhkan proses baseline/resolve yang disepakati operator sebelum deploy migration pertama.
