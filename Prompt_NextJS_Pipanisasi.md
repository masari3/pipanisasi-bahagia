# Paket Prompt Per Menu — Pipanisasi Bahagia (Next.js Fullstack)

**Stack tetap:** Next.js + React + TypeScript + Tailwind CSS + shadcn/ui + Prisma ORM + PostgreSQL + Auth.js/NextAuth. Gunakan Next.js App Router jika proyek baru atau jika repository sudah menggunakan App Router; jangan migrasi router besar-besaran tanpa alasan. Gunakan Vitest/Jest, React Testing Library, dan Playwright sesuai kebutuhan serta konfigurasi yang sudah ada. Jangan gunakan Laravel, Livewire, Blade, Eloquent, atau MariaDB untuk stack ini.

Paket ini dibuat untuk mengurangi bug akibat mengerjakan banyak menu sekaligus. Gunakan **Prompt Fondasi** bersama **satu prompt menu** pada setiap sesi kerja. Jangan memberi agent semua prompt menu sekaligus untuk diimplementasikan secara massal.

---

# A. PROMPT FONDASI — WAJIB DISERTAKAN PADA SETIAP MENU

```text
Anda sedang mengembangkan aplikasi Pipanisasi Bahagia menggunakan Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Prisma ORM, PostgreSQL, dan Auth.js/NextAuth.

TUJUAN KERJA
Selesaikan hanya modul/menu yang disebutkan dalam prompt khusus. Jangan melakukan refactor besar, mengubah schema modul lain, atau mengimplementasikan menu lain di luar scope kecuali perubahan minimum benar-benar diperlukan. Jika ada dependensi lintas modul, jelaskan dan ubah hanya bagian minimum yang diperlukan.

LANGKAH WAJIB SEBELUM MENGUBAH KODE
1. Audit repository dan kondisi aktual aplikasi. Jangan menebak nama route, komponen, tabel, kolom, role, permission, package, atau API.
2. Periksa git status/diff agar perubahan pengguna yang belum di-commit tidak tertimpa.
3. Periksa versi Next.js, React, TypeScript, Prisma, Auth.js/NextAuth, package terkait, struktur `app/` atau `pages/`, komponen UI, route handlers, server actions, schema Prisma, migrations, konfigurasi auth, serta test yang relevan.
4. Jalankan pemeriksaan aman sesuai package manager dan script yang benar-benar tersedia, misalnya `npm run lint`, `npm run typecheck`, test modul terkait, `npx prisma validate`, dan `npx prisma migrate status`. Periksa `package.json` dahulu; gunakan npm/pnpm/yarn yang sesuai lockfile repository.
5. Reproduksi bug bila ada. Catat langkah reproduksi, hasil aktual, hasil yang diharapkan, error log, dan dugaan akar masalah yang didukung bukti.
6. Tulis blueprint modul di `docs/blueprints/<nama-modul>.md` sebelum implementasi. Blueprint memuat tujuan, pengguna/permission, alur bisnis, route, React components, server actions/route handlers, model dan relasi Prisma, aturan validasi, state UI, kondisi error, acceptance criteria, risiko, serta matriks test.
7. Setelah blueprint selesai, lanjutkan implementasi pada scope modul ini tanpa menunggu konfirmasi, kecuali ada blocker yang berisiko merusak data atau memerlukan keputusan bisnis yang tidak dapat disimpulkan dengan aman.

ATURAN IMPLEMENTASI
- Ikuti pola dan konvensi yang sudah dipakai repository jika pola itu sehat dan kompatibel. Jangan membuat pola kedua untuk kebutuhan yang sama.
- Untuk proyek baru, prioritaskan Next.js App Router, Server Components untuk halaman/data yang tidak membutuhkan interaksi browser, Client Components hanya untuk kebutuhan interaktif, serta Route Handlers atau Server Actions untuk mutasi sesuai pola yang konsisten. Jika repository memakai Pages Router, audit dahulu dan jangan migrasi besar tanpa kebutuhan.
- Gunakan TypeScript secara ketat. Hindari `any`; jika memang tidak dapat dihindari, berikan alasan dan batasi area penggunaannya.
- Gunakan Prisma Client untuk akses database. Verifikasi API berdasarkan versi package yang terpasang; jangan mengarang API.
- Gunakan React Hook Form dan Zod jika keduanya sudah digunakan atau cocok untuk formulir. Validasi wajib di server melalui schema/validasi server, bukan hanya di browser.
- Semua tindakan sensitif harus melakukan authentication dan authorization di server. Menyembunyikan tombol pada React bukan pengamanan.
- Jangan membuat data hardcoded untuk operasional. Seed/factory hanya untuk development dan test.
- Jangan membuat tombol, filter, form, pagination, export, modal, atau link yang hanya terlihat berfungsi. Setiap kontrol harus punya perilaku nyata dan test relevan.
- Sertakan loading, empty, validation error, success, dan failure state. Gunakan error boundary/not-found state saat sesuai.
- Hindari N+1 query dan pengambilan data berlebihan; gunakan query Prisma yang selektif, pagination, indexing, dan caching yang tepat.
- Untuk upload, validasi MIME type, ekstensi, ukuran, akses, dan lokasi penyimpanan. Gunakan storage adapter agar local storage development dapat diganti dengan S3-compatible storage.
- Untuk perubahan data yang saling terkait, gunakan Prisma transactions dan strategi concurrency/locking yang sesuai dengan PostgreSQL. Periksa dukungan database/package sebelum memilih teknik locking.
- Jangan menambahkan package sebelum memeriksa apakah kebutuhan dapat ditangani oleh package yang sudah terpasang atau fitur Next.js/React bawaan.
- Jangan mengganti file konfigurasi, `.env`, database bersama/production, atau file yang tidak berhubungan dengan scope.
- DILARANG menjalankan `prisma migrate reset`, `prisma db push --force-reset`, menghapus volume database, truncate, atau perintah destruktif pada database berisi data nyata. Jangan menghapus data pengguna.
- Jika schema perlu diubah, buat migration Prisma baru yang aman dan backward-compatible sejauh memungkinkan. Jangan mengubah migration yang sudah dipakai di lingkungan bersama tanpa alasan kuat.
- Jangan memperbaiki test dengan melonggarkan assertion atau menghapus test yang gagal. Cari akar masalah dan perbaiki implementasi.

PROTOKOL TESTING WAJIB
1. Buat/perbarui test untuk happy path, validasi gagal, akses tanpa izin, akses lintas pengguna/record, edge case, dan persistensi database sesuai relevansi modul.
2. Gunakan database testing terisolasi dan data/factory/seed khusus test sesuai pola repository. Jangan menjalankan test destruktif di database development/production.
3. Uji komponen dengan React Testing Library dan Vitest/Jest bila tersedia. Uji server actions/route handlers, autentikasi, otorisasi, serta database dengan test yang sesuai struktur aplikasi.
4. Jalankan test spesifik modul terlebih dahulu, lalu test regresi terkait. Jalankan seluruh test suite jika waktu dan lingkungan memungkinkan.
5. Jalankan pemeriksaan tambahan yang relevan, misalnya lint, TypeScript typecheck, `npx prisma validate`, pemeriksaan migration, dan production build. Jangan mengklaim command berhasil jika tidak benar-benar dijalankan.
6. Jika browser testing tersedia, gunakan Playwright untuk memeriksa alur penting pada desktop dan mobile. Jika tidak tersedia, nyatakan bahwa pengujian browser manual belum dilakukan.
7. Pastikan tidak ada error baru, route rusak, schema/migration tertinggal, build gagal, atau bug regresi pada menu terkait.

GIT WORKFLOW DAN COMMIT WAJIB
1. Sebelum mengubah file, jalankan `git status --short`, `git branch --show-current`, dan periksa diff yang sudah ada. Identifikasi perubahan yang dibuat pengguna sebelum pekerjaan dimulai.
2. Jangan menimpa, membatalkan, men-stage, atau memasukkan perubahan lama milik pengguna ke commit. Jangan gunakan `git reset --hard`, `git checkout --`, `git restore` pada file yang tidak Anda ubah, atau perintah destruktif lain untuk membersihkan working tree.
3. Setiap perubahan yang Anda buat untuk memperbaiki bug, menambah fitur, meningkatkan test, memperbarui dokumentasi, menyesuaikan konfigurasi, atau menyelesaikan temuan harus di-commit dengan Conventional Commits setelah verifikasi yang relevan.
4. Jika menemukan bug yang dapat diperbaiki dalam scope, perbaiki akar masalah, tambahkan/perbarui regression test, jalankan test, lalu commit. Jika temuan belum dapat diperbaiki karena di luar scope atau berisiko, catat secara jelas pada laporan atau dokumen temuan yang relevan. Jika Anda membuat/memperbarui dokumen temuan di repository, commit perubahan dokumentasi tersebut. Jangan membuat empty commit hanya untuk mencatat temuan.
5. Gunakan format pesan: `<type>(<scope>): <ringkasan singkat>`; gunakan ringkasan yang spesifik dan berorientasi tindakan. Scope dapat memakai nama modul, misalnya `donasi`, `rab`, `dashboard`, `auth`, atau `ui`.
6. Pilih prefix sesuai perubahan:
   - `feat`: fitur baru, misalnya `feat(donasi): tambah verifikasi pembayaran`.
   - `fix`: perbaikan bug, misalnya `fix(rab): perbaiki perhitungan total item`.
   - `chore`: pemeliharaan atau tugas rutin, misalnya `chore(deps): perbarui dependency`.
   - `refactor`: penataan ulang kode tanpa mengubah perilaku, misalnya `refactor(kegiatan): pisahkan business logic`.
   - `test`: penambahan/perbaikan test saja, misalnya `test(keuangan): tambah uji perhitungan saldo`.
   - `docs`: dokumentasi, blueprint, atau catatan temuan, misalnya `docs(proposal): lengkapi blueprint modul`.
   - `style`: perubahan format/styling tanpa perubahan logika, misalnya `style(ui): rapikan tampilan mobile`.
   - `perf`: optimasi performa, misalnya `perf(dashboard): optimalkan query statistik`.
   - `build`: perubahan build tools atau dependency/build configuration, misalnya `build(nextjs): perbaiki konfigurasi build`.
   - `ci`: perubahan pipeline CI, misalnya `ci(test): tambahkan pemeriksaan typecheck`.
   - `revert`: membatalkan commit sebelumnya bila benar-benar diperlukan.
7. Satu commit harus mewakili satu perubahan logis. Jangan menggabungkan beberapa fitur yang tidak berhubungan dalam satu commit. Jika perubahan modul membutuhkan beberapa tahapan yang terpisah dan masing-masing valid, buat commit terpisah sesuai kebutuhan.
8. Stage hanya file yang memang dibuat/diubah untuk tugas ini. Jangan langsung memakai `git add .` atau `git add -A` tanpa memeriksa semua perubahan karena dapat memasukkan file rahasia, hasil build, atau perubahan pengguna.
9. Sebelum commit, periksa `git diff`, `git diff --check`, test yang relevan, lint/typecheck/build sesuai scope, lalu tinjau `git diff --cached --check` dan `git diff --cached`. Jika test yang berkaitan dengan perubahan gagal, perbaiki dahulu dan jangan menyembunyikan kegagalan. Bila ada kegagalan baseline yang terbukti tidak terkait, laporkan bukti serta statusnya dengan jelas.
10. Contoh urutan command (sesuaikan nama file dan package manager dengan repository; jangan menyalin path contoh secara membabi buta):

   ```bash
   git status --short
   git branch --show-current
   git diff --stat
   # Jalankan lint, typecheck, test, dan/atau build yang relevan.
   git diff --check
   git add path/to/file-yang-diubah path/to/test-yang-diubah
   git diff --cached --check
   git diff --cached
   git commit -m "fix(donasi): perbaiki validasi status pembayaran"
   git status --short
   git log -1 --format='%h %s'
   ```

11. Setelah commit, pastikan commit memang tercatat. Laporkan hash dan pesan commit, test yang dijalankan, serta apakah working tree masih memiliki perubahan. Jangan memasukkan perubahan pengguna yang tidak terkait ke commit. Jangan menjalankan `git push`, mengubah riwayat commit, atau amend commit yang sudah ada kecuali diminta secara eksplisit.
12. Jika repository belum menggunakan Git, jangan menginisialisasi atau mengubah konfigurasi Git secara diam-diam. Laporkan bahwa commit tidak dapat dibuat dan jelaskan tindakan yang dibutuhkan. Jika tidak ada perubahan file sama sekali, jangan membuat empty commit.

FORMAT HASIL AKHIR
Laporkan:
A. Ringkasan audit dan akar masalah yang ditemukan.
B. Blueprint/keputusan desain.
C. File yang dibuat/diubah beserta alasan.
D. Schema Prisma/migration/route/server action/permission yang berubah.
E. Test yang ditambahkan dan hasil command aktual.
F. Skenario manual yang masih perlu dilakukan.
G. Risiko atau pekerjaan tertunda, jika ada.
H. Hasil Git: prefix/type yang dipilih, hash dan pesan commit, serta status working tree; jika tidak commit, jelaskan alasannya.
I. Jangan menyatakan selesai jika ada test atau build gagal yang belum dijelaskan.
```

---

# B. PROMPT PER MENU

> Cara pakai: salin **Prompt Fondasi** di atas, lalu tambahkan **satu** prompt menu dari daftar di bawah. Kerjakan satu menu sampai test lulus sebelum pindah ke menu berikutnya.

## 1. Fondasi Aplikasi, Layout, dan Navigasi

```text
SCOPE: Audit dan sempurnakan fondasi UI aplikasi, layout React, navigasi, serta route shell. Jangan mengubah business logic modul lain.

BLUEPRINT DAN ANALISIS
- Identifikasi root layout, layout publik dan dashboard, sidebar desktop, navbar, footer, drawer mobile, bottom navigation bila sudah digunakan, design tokens, dan komponen UI bersama.
- Petakan route yang aktif dan menu yang boleh tampil untuk masing-masing role.
- Periksa route duplikat, link mati, nama route tidak konsisten, menu aktif yang salah, hydration mismatch, boundary Server/Client Component yang keliru, layout bertumpuk, serta asset yang gagal dimuat.
- Tentukan standar komponen reusable: button, input, select, textarea, badge, alert, modal/dialog, table, pagination, empty state, loading state, skeleton, toast, dan confirmation dialog.

IMPLEMENTASI
- Pertahankan karakter desain referensi Pipanisasi Bahagia: dark teal, bersih, profesional, card statistik, dan tabel yang mudah dibaca.
- Gunakan App Router dan nested layouts jika proyek memang menggunakan App Router. Jangan menambahkan `use client` ke seluruh layout tanpa kebutuhan.
- Pastikan sidebar fixed/collapsible di desktop dan menjadi drawer yang dapat dibuka/ditutup di mobile.
- Semua link harus menuju route valid atau diberi alasan jelas bila belum tersedia; jangan gunakan `href="#"` untuk kontrol fungsional.
- Gunakan shadcn/ui yang tersedia di repository dan jangan membuat implementasi duplikat untuk komponen yang sama.
- Jangan melakukan rewrite visual menyeluruh jika cukup memperbaiki komponen yang bermasalah.

ACCEPTANCE TEST
- Route yang dimasukkan pada navigasi valid.
- Menu aktif sesuai URL/route.
- Menu sensitif tersembunyi sesuai permission dan route/action tetap terlindungi server-side.
- Layout tidak overflow pada lebar 320, 375, 768, 1024, dan desktop.
- Drawer dapat dibuka dan ditutup; link dapat diklik; toast dan error validation terlihat.
- Tidak ada hydration error, console error, atau asset error yang dapat direproduksi.
```

## 2. Authentication dan Profil Pengguna

```text
SCOPE: Login, logout, reset password, verifikasi email bila diaktifkan, dan profil akun. Jangan membangun ulang autentikasi jika sistem yang tersedia sudah benar.

BLUEPRINT DAN ANALISIS
- Audit mekanisme auth yang sekarang dipasang, route publik/terproteksi, session/cookie, callback/redirect, rate limiting, reset password, middleware/proxy sesuai versi Next.js, dan cara role ditetapkan.
- Periksa konfigurasi Auth.js/NextAuth yang benar-benar terpasang dan versinya. Jangan mengasumsikan API konfigurasi antarversi sama.
- Tentukan field profil yang boleh diperbarui dan field sensitif yang tidak boleh diubah sembarang user.
- Pastikan reset password menggunakan alur token yang aman dan terverifikasi, bukan reset manual tanpa verifikasi.

IMPLEMENTASI
- Pastikan login/logout aman, session/cookie dikonfigurasi dengan benar, dan logout mengakhiri sesi sesuai adapter/provider yang digunakan.
- Validasi seluruh input di server. Pesan login tidak boleh membocorkan keberadaan akun secara tidak perlu.
- User biasa hanya bisa memperbarui profilnya sendiri. Perubahan email/password harus melalui mekanisme verifikasi yang sesuai.
- Tidak boleh ada registrasi admin terbuka kecuali memang sengaja dikonfigurasi.
- Lindungi Server Actions dan Route Handlers, bukan hanya halaman. Periksa akses langsung ke URL dan mutasi.

TEST
- Login sukses/gagal, logout, halaman terlindungi untuk guest, halaman auth untuk user yang sudah login, reset password bila tersedia, validasi field, rate limit bila terkonfigurasi, dan profil tidak dapat mengubah profil user lain.
- Pastikan password/hash/token/session rahasia tidak pernah tampil di response client atau log.
```

## 3. Dashboard

```text
SCOPE: Dashboard admin dan widget statistik.

BLUEPRINT DAN ANALISIS
- Inventarisasi setiap kartu, grafik, daftar transaksi, filter periode, dan sumber datanya.
- Untuk setiap angka, tulis rumus bisnis dan filter status yang disertakan. Bedakan angka global dan angka berdasarkan periode/kegiatan.
- Tentukan behavior saat database kosong, tidak ada transaksi, periode tidak valid, dan user tidak berhak melihat data tertentu.

IMPLEMENTASI
- Ambil data dari database menggunakan query agregasi yang efisien; jangan hardcode angka atau mengambil semua transaksi ke PHP untuk dihitung satu per satu.
- Gunakan data yang konsisten dengan modul keuangan: hanya transaksi yang memenuhi status resmi yang ikut dihitung.
- Filter periode harus memengaruhi kartu dan grafik secara konsisten. Pastikan timezone dan batas tanggal tidak menyebabkan data hilang.
- Tampilkan skeleton/loading, empty state, error state, dan format rupiah/tanggal Indonesia.

TEST
- Verifikasi setiap kartu dengan data factory yang sudah diketahui.
- Verifikasi rentang tanggal, bulan tanpa transaksi, kegiatan kosong, role berbeda, dan data yang berstatus pending/rejected.
- Uji tidak ada query N+1 yang jelas pada daftar dashboard dan tampilan mobile tidak overflow.
```

## 4. Data Kegiatan

```text
SCOPE: CRUD, pencarian, filter, detail, status, dan pengarsipan kegiatan.

BLUEPRINT DAN ANALISIS
- Petakan field wajib, relasi proposal/RAB/donasi/pengeluaran/agenda/dokumentasi/laporan, slug, kode kegiatan, dan state transition status.
- Tentukan apakah kode kegiatan dan slug dibuat otomatis serta bagaimana mencegah duplikasi saat dua user membuat kegiatan berbarengan.
- Tentukan aturan menghapus/mengarsipkan kegiatan yang sudah memiliki transaksi atau laporan.

IMPLEMENTASI
- Sediakan list, search, filter status/lokasi/tanggal, sort, pagination, create, edit, detail, dan archive.
- Jangan percaya ID atau field sensitif dari client payload, query string, form, atau Server Action; ambil identitas pengguna dari sesi yang tervalidasi dan otorisasi setiap record di server.
- Cegah hard delete bila kegiatan sudah memiliki transaksi/relasi penting; gunakan archive/soft delete sesuai kebijakan.
- Validasi tanggal selesai tidak lebih awal dari tanggal mulai. Slug/kode harus unik dan stabil sesuai kebijakan.

TEST
- CRUD sukses, validasi wajib, unique slug/kode, search/filter/sort/pagination, tanggal tidak valid, akses berdasarkan role, kegiatan berelasi tidak terhapus sembarang, dan relasi data tetap benar.
```

## 5. Proposal Kegiatan

```text
SCOPE: Penyusunan, revisi, persetujuan, lampiran, dan download proposal.

BLUEPRINT DAN ANALISIS
- Pastikan satu proposal terkait dengan kegiatan yang benar; tentukan apakah satu kegiatan boleh memiliki banyak versi proposal.
- Petakan status draft/review/approved/rejected/published yang benar-benar diperlukan dan siapa berhak melakukan transisi.
- Identifikasi field proposal, file PDF, RAB terkait, sumber anggaran potensial, serta data yang akan muncul pada PDF.

IMPLEMENTASI
- Buat CRUD sesuai lifecycle, preview detail, upload/download aman, dan export/cetak jika termasuk scope repository.
- Revisi proposal yang telah disetujui tidak boleh menghapus histori tanpa jejak. Jika perlu, simpan revisi/versi.
- Pastikan data proposal yang digunakan pada laporan berasal dari versi yang tepat.

TEST
- Create/edit, status transition yang diizinkan dan ditolak, file upload valid/invalid, akses download, hubungan proposal-kegiatan, revisi, export, dan validasi semua field wajib.
```

## 6. RAB dan Item RAB

```text
SCOPE: Pembuatan dan pengelolaan RAB beserta item, total, revisi, dan status persetujuan.

BLUEPRINT DAN ANALISIS
- Periksa schema dan kode perhitungan RAB. Konfirmasikan satuan, volume, harga satuan, pembulatan, subtotal, kategori, dan status RAB.
- Tentukan relasi kegiatan-RAB-item dan apakah satu kegiatan boleh punya beberapa revisi RAB.
- Tentukan apa yang terjadi jika RAB sudah disetujui atau telah menjadi dasar laporan.

IMPLEMENTASI
- Hitung subtotal item dan total RAB di server. Jangan percaya nilai subtotal/total yang dikirim browser.
- Validasi volume/harga non-negatif sesuai kebijakan, jumlah item, serta satuan yang wajar.
- Pertahankan histori versi yang disetujui. Perubahan total harus konsisten pada halaman detail, dashboard, dan PDF.
- Jangan menyamakan total RAB dengan pengeluaran aktual; keduanya adalah konsep berbeda.

TEST
- Perhitungan beberapa item, nilai nol/batas, validasi negatif, update/hapus item, perubahan urutan, RAB kosong, revisi disetujui, total sama di UI dan PDF, serta proteksi akses.
```

## 7. Master Donatur

```text
SCOPE: Data master individu, komunitas, perusahaan, atau lembaga donatur.

BLUEPRINT DAN ANALISIS
- Audit apakah donatur dapat berupa orang atau organisasi dan bagaimana donasi lama terhubung ke data master.
- Tentukan penanganan duplikasi, field opsional, privasi, dan siapa yang boleh melihat kontak donatur.
- Pastikan pencarian tidak membocorkan informasi yang tidak sesuai role.

IMPLEMENTASI
- Sediakan CRUD, search, filter tipe/status, pagination, detail, dan ringkasan donasi yang bersumber dari transaksi.
- Jangan menghapus donatur yang masih terkait transaksi secara cascade tanpa pertimbangan. Gunakan nonaktifkan/arsip bila diperlukan.
- Hindari duplikasi yang tidak sengaja, tetapi jangan menggabungkan data secara otomatis hanya karena nama mirip.

TEST
- CRUD, duplikasi email/nomor sesuai aturan, field opsional, donatur tanpa transaksi, donatur dengan banyak transaksi, proteksi data kontak, dan perlindungan relasi saat arsip/hapus.
```

## 8. Dana Masuk / Donasi Admin

```text
SCOPE: Input donasi oleh admin/bendahara, bukti transaksi, verifikasi, penolakan, dan daftar dana masuk.

BLUEPRINT DAN ANALISIS
- Bedakan data donasi, identitas donatur, bukti pembayaran, status verifikasi, dan dampak terhadap saldo.
- Periksa apakah nomor transaksi unik, metode pembayaran, tanggal transaksi, kegiatan, status, verifier, serta timestamp verifikasi sudah dimodelkan.
- Definisikan transisi status yang sah. Jangan mengizinkan verifikasi ulang yang menggandakan dana.

IMPLEMENTASI
- Hanya transaksi VERIFIED masuk ke agregat dana masuk.
- Verifikasi dilakukan di server dengan otorisasi dan transaksi database. Catat siapa dan kapan memverifikasi.
- Perubahan nominal/kegiatan setelah verifikasi harus dibatasi dan menghasilkan audit trail atau reversal yang jelas.
- Upload bukti harus private jika mengandung data sensitif. Sediakan preview/download sesuai permission.

TEST
- Pending/rejected tidak masuk saldo, verified masuk tepat satu kali, cegah double-submit, verifikasi oleh role tidak berwenang ditolak, nominal tidak valid ditolak, bukti tidak valid ditolak, filter tanggal/kegiatan/status akurat, dan saldo setelah perubahan status benar.
```

## 9. Pengeluaran

```text
SCOPE: Pembuatan, pengeditan, verifikasi, pembatalan, bukti pembayaran, dan daftar pengeluaran.

BLUEPRINT DAN ANALISIS
- Identifikasi lifecycle pengeluaran dan kapan ia memengaruhi saldo.
- Periksa kebutuhan persetujuan, kategori, bukti, nomor transaksi, vendor/penerima, tanggal, serta hubungan dengan kegiatan.
- Tentukan bagaimana aplikasi mencegah saldo negatif dan pengeluaran bersamaan yang melampaui saldo.

IMPLEMENTASI
- Hanya pengeluaran VERIFIED mengurangi saldo.
- Validasi saldo dilakukan di server dalam transaksi database. Terapkan locking yang sesuai pada record/akun/kegiatan yang menjadi dasar perhitungan bila diperlukan.
- Jangan mempercayai nominal, saldo, status, verifier, atau user ID dari browser.
- Setelah transaksi diverifikasi, edit/hapus harus melalui permission dan jejak pembatalan/reversal yang benar.

TEST
- Pending/rejected tidak mengurangi saldo, verified mengurangi satu kali, pengeluaran melebihi saldo ditolak, skenario concurrency bila dapat diuji, role tanpa izin ditolak, nominal nol/negatif ditolak, bukti aman, dan pembatalan tercermin secara konsisten.
```

## 10. Agenda Kegiatan

```text
SCOPE: CRUD agenda dan tampilan list/timeline/kalender yang sudah digunakan aplikasi.

BLUEPRINT DAN ANALISIS
- Periksa struktur tanggal dan waktu, zona waktu aplikasi, relasi kegiatan, penanggung jawab, status, serta behavior agenda lintas hari.
- Tentukan field minimum dan filter yang benar-benar diperlukan.

IMPLEMENTASI
- Sediakan CRUD, pencarian, filter kegiatan/periode/status, pagination, dan tampilan responsive.
- Validasi waktu selesai dan tanggal agenda. Jangan membuat komponen kalender kompleks jika list/timeline sudah memenuhi kebutuhan.

TEST
- CRUD, tanggal/waktu tidak valid, filter periode, agenda tanpa penanggung jawab, role, relasi kegiatan, empty state, dan tampilan pada layar kecil.
```

## 11. Dokumentasi Kegiatan

```text
SCOPE: Upload gambar/file dokumentasi, metadata, edit caption, kategori, pengurutan, serta penghapusan/arsip.

BLUEPRINT DAN ANALISIS
- Audit storage provider/adapter, file publik/privat, limit upload, thumbnail, metadata, dan relasi dokumentasi-kegiatan.
- Tentukan kategori dokumentasi serta apakah foto menunggu persetujuan sebelum tampil publik.
- Periksa kemungkinan file orphan ketika record gagal tersimpan atau dihapus.

IMPLEMENTASI
- Validasi MIME, ekstensi, ukuran, dan jumlah file. Gunakan nama file aman yang tidak berasal mentah dari input pengguna.
- Gunakan storage adapter/service; jangan meng-hardcode path server. Simpan metadata file di database dan letakkan akses provider di server, bukan di client bundle.
- Upload multi-file harus menangani kegagalan parsial dengan jelas. Bersihkan file yang benar-benar tidak lagi direferensikan, tanpa menghapus file milik record lain.
- Pisahkan dokumentasi internal dari file yang dipublikasikan.

TEST
- Upload valid, tipe/ukuran tidak valid, multiple upload, caption/kategori, hak akses, file tidak dapat diakses tanpa izin, penghapusan aman, rollback jika DB gagal, dan tampilan gallery.
```

## 12. Galeri Publik

```text
SCOPE: Halaman galeri public dan detail dokumentasi yang sudah disetujui untuk publikasi.

BLUEPRINT DAN ANALISIS
- Tentukan query hanya mengambil kegiatan/dokumentasi berstatus publikasi yang sah.
- Petakan filter kegiatan, kategori, pagination, detail, lightbox, dan fallback thumbnail.
- Periksa apakah private media bisa diakses melalui URL langsung.

IMPLEMENTASI
- Buat galeri responsive, lazy loading, pagination, detail yang relevan, dan empty state.
- Jangan tampilkan bukti transfer, data kontak donatur, gambar internal, atau file yang belum dipublikasikan.

TEST
- Hanya media publik tampil, media private ditolak termasuk direct URL, filter/pagination, file hilang, akses detail, SEO metadata, dan responsive layout.
```

## 13. Laporan Keuangan

```text
SCOPE: Laporan dana masuk, dana keluar, saldo, ringkasan per kegiatan/periode, filter, print, dan export.

BLUEPRINT DAN ANALISIS
- Buat kamus rumus tiap kolom dan konfirmasikan status transaksi yang dihitung.
- Pastikan filter tanggal inklusif/eksklusif jelas dan konsisten pada ringkasan serta detail transaksi.
- Bedakan saldo periode berjalan dari saldo kumulatif bila keduanya diperlukan.
- Audit keselarasan laporan dengan sumber data transaksi dan timezone.

IMPLEMENTASI
- Hitung agregat dari transaksi sah. Jangan menjumlahkan data yang telah diagregasi lalu menjumlahkannya kembali.
- Gunakan query database yang efisien dan filter yang sama untuk angka, tabel, dan export.
- Format Rupiah Indonesia. Tampilkan sumber data, periode, dan waktu pembuatan laporan.
- Export harus menggunakan filter aktif yang sama dengan tampilan layar.

TEST
- Uji angka menggunakan dataset kecil yang diketahui; dana masuk Rp44.650.000, dana keluar Rp38.612.000 menghasilkan saldo Rp6.038.000.
- Uji pending/rejected, tanggal batas, periode tanpa transaksi, beberapa kegiatan, export cocok dengan tabel, hak akses, dan tidak ada selisih antara UI dan PDF/XLSX.
```

## 14. Laporan Pertanggungjawaban Donasi (LPJ)

```text
SCOPE: Halaman LPJ seperti desain referensi, pembuatan laporan, preview, approval, publikasi, revisi, dan cetak PDF.

BLUEPRINT DAN ANALISIS
- Petakan sumber setiap section: identitas kegiatan, proposal, RAB, dana masuk, pengeluaran, saldo, dokumentasi, catatan, dan tanggal pelaksanaan.
- Tentukan apakah laporan merupakan data live atau snapshot. Untuk laporan yang sudah dipublikasikan, rancang mekanisme versi/snapshot agar angka historis tidak berubah diam-diam.
- Tentukan workflow draft → review → published → archived dan siapa berhak melakukan transisi.

IMPLEMENTASI
- Buat layout mirip screenshot: kartu ringkasan, panel proposal, panel laporan keuangan, tabel dana masuk/keluar, saldo, ucapan terima kasih, catatan, dan dokumentasi.
- Semua angka dihasilkan dari query/service sumber kebenaran yang sama dengan laporan keuangan.
- Jangan menggunakan total RAB sebagai pengganti total pengeluaran aktual.
- Sediakan preview layar, print stylesheet, PDF A4, metadata laporan, dan kontrol publikasi.
- Halaman publik hanya boleh menampilkan LPJ yang sudah diterbitkan.

TEST
- Angka dan saldo sesuai transaksi verified, RAB terpisah dari aktual, laporan draft tidak tampil publik, approval tanpa permission ditolak, revisi tercatat, snapshot published stabil, PDF konsisten dengan preview, kegiatan kosong ditangani, dan layout A4/mobile valid.
```

## 15. Arsip Kegiatan

```text
SCOPE: Daftar kegiatan yang diarsipkan, detail arsip, restore jika didukung, dan akses read-only.

BLUEPRINT DAN ANALISIS
- Periksa arti archive terhadap status kegiatan, soft delete, relasi transaksi, dan laporan yang sudah dipublikasikan.
- Tentukan siapa yang boleh mengarsipkan/memulihkan dan apakah kegiatan yang belum lengkap boleh diarsipkan.

IMPLEMENTASI
- Arsip tidak menghapus transaksi atau histori.
- Buat filter, search, tanggal arsip, alasan arsip bila dibutuhkan, dan akses detail read-only.
- Pemulihan harus mengembalikan kegiatan tanpa merusak relasi.

TEST
- Kegiatan aktif tidak muncul pada arsip, kegiatan terarsip muncul, restore sesuai permission, transaksi tetap ada, route detail valid, dan operasi berulang tidak menggandakan perubahan.
```

## 16. Download Dokumen

```text
SCOPE: Halaman daftar dan download dokumen yang boleh diakses oleh pengguna terkait.

BLUEPRINT DAN ANALISIS
- Inventarisasi tipe dokumen: proposal PDF, RAB, laporan, bukti transaksi, lampiran, dan dokumen lain.
- Klasifikasikan publik vs privat dan definisikan permission per tipe dokumen.
- Audit path storage dan apakah file disajikan melalui URL publik atau controller/route terproteksi.

IMPLEMENTASI
- Gunakan Route Handler/server-side endpoint yang terproteksi atau URL bertanda tangan dengan masa berlaku. Validasi otorisasi sebelum mengirim file privat.
- Jangan menerima path file bebas dari request pengguna. Gunakan ID record lalu resolve path dari database.
- Tangani file yang tidak ditemukan dengan pesan aman tanpa membocorkan path server.

TEST
- Download authorized berhasil, guest/role tak berhak ditolak, path traversal tidak mungkin, file tidak ditemukan ditangani, file privat tidak dapat diambil melalui URL alternatif, dan nama file download aman.
```

## 17. User Management

```text
SCOPE: CRUD pengguna, aktivasi/nonaktif, role assignment, reset password administratif, dan profil user.

BLUEPRINT DAN ANALISIS
- Audit model User dan struktur role/permission yang telah ada; jangan membuat sistem RBAC paralel.
- Tentukan field aman untuk list/detail/edit dan batasan perubahan akun super admin.
- Tentukan apakah user dengan histori transaksi/audit boleh dihapus atau hanya dinonaktifkan.

IMPLEMENTASI
- Sediakan search, filter status/role, pagination, create/edit, activate/deactivate, dan reset yang aman.
- Jangan tampilkan hash password. Jangan izinkan user mengangkat role dirinya sendiri tanpa kewenangan.
- Cegah penghapusan atau penonaktifan akun super admin terakhir jika sistem membutuhkannya.

TEST
- CRUD, duplikasi email, password policy, role assignment, privilege escalation ditolak, akun nonaktif tidak dapat login jika itu kebijakan sistem, akun terakhir terlindungi, dan histori tetap terjaga.
```

## 18. Role dan Permission

```text
SCOPE: RBAC, daftar role, daftar permission, penetapan user-role, serta kontrol akses UI/server.

BLUEPRINT DAN ANALISIS
- Inventarisasi seluruh route dan action sensitif. Buat matriks role × permission × aksi (view/create/update/delete/verify/publish/export).
- Tentukan permission granular, misalnya donasi.verify, pengeluaran.verify, laporan.publish, user.manage, dan audit.view.
- Audit apakah setiap Server Action, Route Handler, server data access layer, download, dan endpoint backend memeriksa permission.

IMPLEMENTASI
- Gunakan satu mekanisme RBAC yang konsisten dan package yang memang sudah terpasang jika kompatibel.
- Terapkan pemeriksaan pada server. Menu yang disembunyikan tetap harus memiliki proteksi route/action.
- Perubahan permission harus diberi otorisasi ketat dan dicatat di audit log.

TEST
- Buat tes positif dan negatif untuk tiap role penting, termasuk akses langsung ke URL/action, parameter ID milik entitas lain, export, upload/download, verifikasi, publikasi, dan perubahan role.
- Pastikan tidak ada privilege escalation melalui client payload, Server Actions, Route Handlers, mass assignment Prisma, atau IDOR.
```

## 19. Pengaturan Sistem

```text
SCOPE: Pengaturan nama organisasi, logo, kontak publik, konfigurasi tampilan, dan preferensi aplikasi yang memang diperlukan.

BLUEPRINT DAN ANALISIS
- Pisahkan setting yang aman ditampilkan publik dari secret/config environment.
- Tentukan tipe, nilai default, validasi, serta siapa yang dapat memperbarui setting.
- Audit cache/config agar perubahan setting tampil konsisten tanpa menyimpan secret ke database tanpa kebutuhan.

IMPLEMENTASI
- Buat form terstruktur per kelompok pengaturan. Validasi nilai dan upload logo secara aman.
- Jangan menyediakan editor UI untuk APP_KEY, database password, mail password, token atau secret server.
- Perubahan penting harus dicatat dengan audit log.

TEST
- Validasi setting, role yang berhak, logo valid/tidak valid, perubahan tampil pada halaman yang tepat, tidak membocorkan secret, dan fallback jika setting kosong.
```

## 20. Public Website

```text
SCOPE: Beranda, Tentang Kami, daftar/detail kegiatan, laporan publik, galeri, kontak, navigasi dan SEO.

BLUEPRINT DAN ANALISIS
- Petakan setiap halaman publik, query, slug, status publikasi, komponen reusable, metadata, dan CTA.
- Definisikan aturan tegas: hanya kegiatan/laporan/media yang dipublikasikan yang bisa diakses secara publik.
- Pastikan data privat tidak muncul melalui relasi, JSON, HTML source, atau endpoint internal.

IMPLEMENTASI
- Bangun halaman dengan Next.js App Router, Server Components, dan Client Components hanya saat diperlukan. Jangan membuat frontend terpisah dari backend Next.js yang sudah dipilih.
- Implementasikan loading/empty/error state bila data dinamis, pagination pada list, SEO metadata, Open Graph, sitemap, dan robots.txt sesuai konfigurasi.
- CTA harus menuju route nyata. Kontak dan formulir memiliki validasi server dan feedback.

TEST
- Halaman publik bisa dibuka guest, data draft/private tidak muncul, slug tidak valid menghasilkan 404 yang sesuai, pagination/filter bekerja, metadata benar, form kontak tervalidasi, dan layout responsive.
```

## 21. Form Donasi Publik

```text
SCOPE: Formulir donasi publik, pembuatan transaksi pending, halaman status/sukses, dan instruksi pembayaran.

BLUEPRINT DAN ANALISIS
- Petakan data yang diperlukan, validasi nominal, pilihan kegiatan yang dapat menerima donasi, privasi donatur, bukti pembayaran, anti-spam, dan status awal.
- Bedakan pengajuan donasi dengan pembayaran terkonfirmasi. Jangan menganggap submission form sebagai pembayaran berhasil.
- Tentukan nomor transaksi unik dan mekanisme pencegahan double-submit.

IMPLEMENTASI
- Default status PENDING kecuali provider pembayaran yang terverifikasi memang mengonfirmasi transaksi.
- Validasi kegiatan aktif, nominal, metode, file bukti, kontak, dan persetujuan privasi.
- Jangan mengizinkan pengunjung mengubah status menjadi VERIFIED melalui request.
- Sediakan halaman sukses yang menunjukkan nomor transaksi, kegiatan, nominal, instruksi, dan status aktual.

TEST
- Submission valid, validasi gagal, kegiatan tidak aktif, nominal tidak valid, spam/rate limit, duplicate submission, status tetap pending, akses status transaksi milik orang lain dibatasi, serta file bukti privat.
```

## 22. Notifikasi dan Audit Log

```text
SCOPE: Notifikasi internal dan log aktivitas untuk aksi penting.

BLUEPRINT DAN ANALISIS
- Inventarisasi event bisnis yang harus menghasilkan notifikasi dan aksi yang harus masuk audit log.
- Tentukan recipient berdasarkan role/kegiatan, batas retensi, data sebelum-sesudah yang aman, serta aturan akses baca.
- Jangan mencatat password, token, secret, atau payload sensitif secara penuh.

IMPLEMENTASI
- Gunakan service notifikasi yang sesuai arsitektur serta queue/provider jika sudah disiapkan. Jika email/WhatsApp belum dikonfigurasi, berikan status yang jujur dan jangan mengklaim terkirim.
- Audit log dibuat dari sisi server dan tidak boleh dapat diedit/dihapus oleh user biasa.
- Gunakan pagination dan filter pada daftar audit/notifikasi.

TEST
- Event penting menghasilkan notifikasi/log tepat satu kali sesuai desain, akses log dibatasi, data rahasia tersaring, status sudah dibaca tersimpan, queue failure ditangani, dan notifikasi tidak mengubah transaksi bisnis.
```

## 23. Export PDF, Excel, dan Print

```text
SCOPE: Export untuk modul yang sudah selesai, bukan pengganti implementasi modul sumber.

BLUEPRINT DAN ANALISIS
- Untuk setiap tombol export, catat sumber query, filter aktif, kolom, urutan, format nominal/tanggal, nama file, permission, dan kebutuhan snapshot.
- Pastikan export mengambil dataset dan filter yang sama dengan tampilan pengguna.
- Audit package yang sudah terpasang dan kompatibilitasnya dengan versi Next.js, React, Node.js, TypeScript, dan runtime deployment sebelum memilih library export.

IMPLEMENTASI
- Export harus nyata dan dapat diunduh. Jangan membuat tombol dummy.
- Lakukan authorization sebelum membuat file. Untuk data besar, pertimbangkan queue/streaming sesuai kemampuan package.
- PDF LPJ memakai layout A4 dan identitas organisasi. Excel menggunakan tipe data yang tepat untuk tanggal dan nominal.
- Tangani empty dataset dengan output yang jelas.

TEST
- File terunduh, nama/MIME benar, angka cocok dengan layar, filter konsisten, permission dipatuhi, HTML tidak merusak PDF, karakter Indonesia tampil, serta dataset kosong dan besar ditangani.
```

## 24. Security dan Regresi Lintas Menu

```text
SCOPE: Audit keamanan dan integrasi lintas modul setelah beberapa menu dibuat atau diperbaiki.

AUDIT
- Petakan seluruh route, React component, Server Action, Route Handler, Prisma model, file upload/download, transaksi finansial, permission, dan halaman publik.
- Cari route/API tanpa autentikasi atau authorization, Server Action tanpa pemeriksaan permission, akses Prisma yang tidak terotorisasi, IDOR, akses langsung file privat, validasi hanya di browser, query berlebihan, tombol tanpa action, hydration error, serta route/link mati.
- Audit secrets dan environment variable agar nilai privat tidak masuk ke client bundle; hanya variabel dengan prefix publik yang memang aman boleh tersedia di browser.
- Jangan melakukan refactor besar tanpa daftar temuan dan alasan.

TEST REGRESI
- Login/logout dan akses role.
- CRUD kegiatan dan dependensinya.
- Proposal/RAB dan relasi kegiatan.
- Donasi verified dan saldo.
- Pengeluaran verified, batas saldo, serta reversal.
- Dashboard, laporan keuangan, LPJ, dan export menggunakan nilai yang konsisten.
- Dokumen privat tidak bisa diakses publik maupun melalui URL file langsung.
- Publik hanya melihat data yang sudah dipublikasikan.
- Navigasi desktop/mobile, route utama, Server Actions, dan Route Handlers.
- Lint, typecheck, test suite, Prisma validation, dan production build sesuai script yang tersedia.

OUTPUT
Buat matriks route/action × permission, daftar temuan berdasarkan severity, test regresi yang ditambahkan, hasil command yang benar-benar dijalankan, serta risiko tersisa. Perbaiki temuan yang masih berada dalam scope dan aman dilakukan. Jangan mengklaim aman secara menyeluruh hanya berdasarkan test yang terbatas.
```

---

# C. TEMPLATE PROMPT UNTUK MEMPERBAIKI BUG SPESIFIK

Gunakan template ini ketika satu menu sudah ada tetapi sebagian fungsinya error.

```text
Perbaiki bug pada modul/menu: [NAMA MENU].

Gejala yang terlihat:
[TULISKAN ERROR/APA YANG TERJADI]

Langkah reproduksi:
[LANGKAH 1, 2, 3]

Hasil yang diharapkan:
[PERILAKU YANG BENAR]

Hasil aktual:
[PERILAKU SEKARANG]

Konteks tambahan/log:\n[ERROR LOG, SCREENSHOT, TEST YANG GAGAL, ATAU QUERY TERKAIT]

Instruksi:
1. Audit implementasi existing dan reproduksi bug terlebih dahulu.
2. Telusuri akar masalah sampai ke route, React component, Server Action/Route Handler, schema Zod, Prisma model/relasi, database, auth/session, permission, atau frontend sesuai bukti.
3. Jangan langsung menulis ulang seluruh menu.
4. Tulis regression test yang gagal sebelum perbaikan jika feasible, lalu pastikan test itu lulus setelah diperbaiki.
5. Periksa apakah bug juga memengaruhi menu lain yang memakai model/service yang sama.
6. Jalankan test spesifik dan test regresi terkait.
7. Laporkan akar masalah, file yang diubah, bukti test, dan risiko yang tersisa.

Gunakan Prompt Fondasi Next.js di bagian A dan prompt khusus modul [NAMA MENU].
```

---

# D. URUTAN IMPLEMENTASI YANG DISARANKAN

Jangan membangun seluruh menu sekaligus. Urutan kerja yang mengurangi risiko ketergantungan dan bug:

1. Fondasi aplikasi, layout, navigasi, authentication, dan RBAC.
2. Data kegiatan.
3. Proposal kegiatan.
4. RAB.
5. Master donatur.
6. Dana masuk/donasi.
7. Pengeluaran dan kontrol saldo.
8. Agenda dan dokumentasi.
9. Laporan keuangan.
10. Laporan pertanggungjawaban.
11. Arsip dan download dokumen.
12. Galeri dan public website.
13. Form donasi publik.
14. Dashboard dan notifikasi.
15. Export PDF/Excel.
16. Audit security, responsive, dan regresi menyeluruh.

Dashboard diletakkan setelah data sumber utama stabil agar perhitungan statistik tidak dibangun di atas asumsi schema yang berubah.

---

# E. DEFINITION OF DONE PER MENU

Sebuah menu belum boleh dianggap selesai sampai seluruh hal yang relevan terpenuhi:

- [ ] Blueprint dan alur bisnis ditulis.
- [ ] Route dan permission diverifikasi.
- [ ] Relasi model/database diverifikasi.
- [ ] Semua tombol dan form berfungsi.
- [ ] Validasi server-side berfungsi.
- [ ] Loading, empty, error, dan success state tersedia.
- [ ] Search/filter/sort/pagination bekerja jika disediakan.
- [ ] Data tersimpan dan dibaca kembali dari database.
- [ ] Test happy path dan validation failure lulus.
- [ ] Test authorization lulus.
- [ ] Test edge case dan regresi terkait lulus.
- [ ] Tampilan desktop dan mobile diperiksa.
- [ ] Prisma schema/migration, asset build, typecheck, atau command terkait diverifikasi bila diperlukan.
- [ ] Hasil test dilaporkan secara jujur.
- [ ] Perubahan tugas ini sudah di-commit dengan Conventional Commits setelah verifikasi; hash dan pesan commit dicantumkan, atau alasan tidak commit dijelaskan.

---

# F. ATURAN GIT COMMIT — WAJIB UNTUK SEMUA MENU

Gunakan aturan Git pada **Prompt Fondasi** untuk semua menu dan template perbaikan bug. Ringkasnya: periksa working tree terlebih dahulu, jangan memasukkan perubahan pengguna yang tidak terkait, jalankan verifikasi, stage hanya file terkait, lalu buat commit dengan Conventional Commits.

Contoh pesan commit:

```bash
feat(kegiatan): tambah filter status kegiatan
fix(donasi): cegah verifikasi transaksi dua kali
fix(keuangan): validasi saldo sebelum pengeluaran
refactor(rab): pisahkan kalkulasi item ke service
test(lpj): tambah test konsistensi laporan
docs(kegiatan): tambahkan blueprint alur kegiatan
chore(deps): perbarui dependency yang kompatibel
style(ui): rapikan tampilan tabel mobile
perf(dashboard): optimalkan query ringkasan
build(nextjs): perbaiki konfigurasi build
ci(test): jalankan typecheck pada pipeline
```

Jangan membuat empty commit. Jika temuan belum dapat diperbaiki, dokumentasikan dan laporkan; commit dokumentasi jika file repository diubah. Jangan push ke remote tanpa instruksi eksplisit.

## Prinsip utama

**Satu prompt = satu menu/scope. Blueprint → analisis dependensi → implementasi terukur → automated test → regression test → laporan hasil.** Jangan berpindah ke menu berikutnya sebelum modul saat ini stabil atau blocker tersisa didokumentasikan secara jelas.
