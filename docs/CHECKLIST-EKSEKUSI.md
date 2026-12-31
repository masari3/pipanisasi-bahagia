# Checklist Eksekusi Pipanisasi Bahagia

Dibuat 2026-12-31 setelah pull 8 commit dari origin/main.
Status menu mengikuti Prompt_NextJS_Pipanisasi.md (24 menu) dan docs/blueprints/.

## Selesai (sudah diimplementasikan + blueprint)
- [x] Menu 1 Fondasi, layout, navigasi
- [x] Menu 2 Authentication, reset password, profil
- [x] Menu 3 Dashboard statistik dari database
- [x] Menu 4 Data kegiatan (CRUD, arsip, pemulihan)
- [x] Menu 5 Proposal kegiatan (versi, revisi, lampiran privat) — terverifikasi test DB terisolasi 2026-12-31 (73 test lolos)

## Keputusan lokal tertunda (sebelum commit berikutnya)
- [x] Review sisa perubahan lokal: lang="id", overlay drawer di admin-layout, tombol Menu di bottom nav, hapus file CACHED, docs/blueprints/ui-shell.md
- [x] Commit sisa perubahan lokal tersebut (cd1ac94; backup patch + stash tetap disimpan)

## Fondasi kualitas (kerjakan sebelum menu baru) — selesai 2026-12-31
- [x] Siapkan database test terisolasi agar test auth/dashboard/kegiatan/proposal aman dijalankan (`npm run test:db:setup`, database pipanisasi_bahagia_test)
- [x] Sepakati baseline migration Prisma sebelum deploy (docs/BASELINE-MIGRATION.md; DB lokal utama masih kosong, prosedur P3005 terdokumentasi)
- [x] Turunkan lint error (133 -> 18 error, 62 -> 60 warning; sisa 18 adalah react-hooks di halaman menu 6+ dan dibersihkan per menu)
- [x] Audit keamanan API: semua route non-publik kini wajib sesi; POST /api/donasi wajib role SUPER_ADMIN/ADMIN/BENDAHARA
- [x] Tambah script test gabungan dan CI (`npm run test:all`, .github/workflows/ci.yml; 73 test lolos, tsc bersih)

## Menu berikutnya (urutan Prompt_NextJS_Pipanisasi.md)
- [x] Menu 6 RAB dan item RAB (blueprint docs/blueprints/rab.md; approve RAB = target dana)
- [ ] Menu 7 Master donatur (blueprint docs/blueprints/master-donatur.md, menunggu persetujuan)
- [ ] Menu 8 Dana masuk / donasi admin
- [ ] Menu 9 Pengeluaran
- [ ] Menu 10 Agenda kegiatan
- [ ] Menu 11 Dokumentasi kegiatan
- [ ] Menu 12 Galeri publik
- [ ] Menu 13 Laporan keuangan
- [ ] Menu 14 LPJ donasi
- [ ] Menu 15 Arsip kegiatan (sebagian sudah di menu 4, verifikasi)
- [ ] Menu 16 Download dokumen
- [ ] Menu 17 User management
- [ ] Menu 18 Role dan permission
- [ ] Menu 19 Pengaturan sistem
- [ ] Menu 20 Public website (menu lengkap: Beranda, Tentang, Kegiatan, Laporan/transparansi, Galeri, Kontak, Donasi/berdonasi; sisa: SEO, kontak resmi final)
- [ ] Menu 21 Form donasi publik
- [ ] Menu 22 Notifikasi dan audit log
- [ ] Menu 23 Export PDF, Excel, print
- [ ] Menu 24 Security dan regresi lintas menu

## Per menu, definition of done
- [ ] Blueprint menu ditulis dan disetujui sebelum kode
- [ ] API: sesi + role + validasi server, transisi status aman
- [ ] UI: state loading/kosong/error, tidak ada dead link
- [ ] Test API/authz untuk menu tersebut
- [ ] tsc bersih, lint tidak menambah error baru, build lolos
