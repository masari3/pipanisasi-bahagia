# Checklist Eksekusi Pipanisasi Bahagia

Dibuat 2026-12-31 setelah pull 8 commit dari origin/main.
Status menu mengikuti Prompt_NextJS_Pipanisasi.md (24 menu) dan docs/blueprints/.

## Selesai (sudah diimplementasikan + blueprint)
- [x] Menu 1 Fondasi, layout, navigasi
- [x] Menu 2 Authentication, reset password, profil
- [x] Menu 3 Dashboard statistik dari database
- [x] Menu 4 Data kegiatan (CRUD, arsip, pemulihan)
- [x] Menu 5 Proposal kegiatan (versi, revisi, lampiran privat) — perlu verifikasi test dengan DB test terisolasi

## Keputusan lokal tertunda (sebelum commit berikutnya)
- [ ] Review sisa perubahan lokal: lang="id", overlay drawer di admin-layout, tombol Menu di bottom nav, hapus file CACHED, docs/blueprints/ui-shell.md
- [ ] Commit sisa perubahan lokal tersebut atau buang (backup: ~/pipanisasi-local-backup-20261231.patch, stash@{0})

## Fondasi kualitas (kerjakan sebelum menu baru)
- [ ] Siapkan database test terisolasi agar test auth/dashboard/kegiatan/proposal aman dijalankan
- [ ] Sepakati baseline migration Prisma sebelum deploy (risiko P3005, lihat docs/blueprints/proposal-kegiatan.md)
- [ ] Turunkan lint error (baseline 133 error, 62 warning), mulai dari rules-of-hooks di komponen ui dan any di export-pdf
- [ ] Audit keamanan API: /api/donasi belum terdeteksi cek sesi; periksa role/transition semua route mutasi
- [ ] Tambah script test gabungan dan CI (lint + tsc + test)

## Menu berikutnya (urutan Prompt_NextJS_Pipanisasi.md)
- [ ] Menu 6 RAB dan item RAB
- [ ] Menu 7 Master donatur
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
- [ ] Menu 20 Public website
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
