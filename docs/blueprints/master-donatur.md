# Blueprint Menu 7 — Master Donatur

Status: DRAFT untuk persetujuan Abdullah (2027-01-01).

## 1. Audit keadaan awal

- Route ada: `GET/POST /api/donatur`, `GET/PUT/DELETE /api/donatur/[id]`.
  UI hanya daftar `/donatur` (214 baris, dengan form tambah/edit inline).
  Tidak ada halaman detail donatur.
- Model `Donatur`: nama, email?, phone?, alamat?. Relasi ke `Donasi`
  (`donaturId` nullable, `onDelete: SetNull`). Donasi juga menyimpan
  `namaDonatur` snapshot, jadi histori nama tetap ada walau master berubah.
- Daftar API sudah mengembalikan `_count.donasis` dan mendukung search
  nama/email/phone.
- Seed: 16 donatur contoh (majelis taklim, komunitas, perorangan).

## 2. Temuan dari inspeksi kode

| Temuan | Dampak |
|---|---|
| Mutasi tanpa cek role (hanya sesi) | Role apa pun yang login, termasuk DONATUR dan OPERATOR, bisa membuat/mengubah/menghapus master donatur |
| Tanpa validasi server | Email tidak valid, nama kosong/spasi, phone acak lolos; error Prisma bocor sebagai `String(error)` |
| Duplikat bebas | Donatur yang sama bisa dibuat berkali-kali (email/phone sama), riwayat donasi terpecah |
| Hard delete | Donatur terhapus → `donasi.donaturId` jadi null; kaitan riwayat hilang walau snapshot nama tersisa |
| Tidak ada ringkasan kontribusi | Daftar hanya menampilkan jumlah donasi, bukan total nominal terverifikasi & donasi terakhir |
| Pagination tak tervalidasi | page/limit negatif atau raksasa langsung dipakai |

## 3. Keputusan bisnis yang diusulkan (perlu persetujuan)

1. **Hak akses:** baca = SUPER_ADMIN, ADMIN, BENDAHARA (data kontak donatur
   adalah data pribadi; OPERATOR tidak perlu). Tulis (buat/edit) =
   SUPER_ADMIN, ADMIN, BENDAHARA. Hapus = SUPER_ADMIN, ADMIN saja.
   ← alternatif: OPERATOR boleh baca untuk keperluan lapangan.
2. **Anti-duplikat:** email dan phone (dinormalisasi: email lowercase,
   phone format 62…) unik bila diisi; bentrok → 409 dengan pesan jelas
   menunjuk donatur yang sudah ada. Nama boleh sama (banyak "Hamba Allah").
3. **Hapus aman:** donatur yang sudah punya donasi tidak bisa dihapus (409);
   hanya donatur tanpa riwayat yang bisa dihapus. Tidak ada soft-delete
   kolom baru kecuali Abdullah menginginkan arsip donatur.
4. **Ringkasan kontribusi:** daftar & detail menampilkan jumlah donasi,
   total nominal VERIFIED, dan tanggal donasi terakhir — dihitung server
   dari tabel Donasi, bukan kolom cache.
5. **Detail donatur:** halaman `/donatur/[id]` berisi profil, ringkasan,
   dan riwayat donasi (kegiatan, tanggal, nominal, metode, status) dengan
   tautan ke kegiatan. Ini juga fondasi Menu 8 (donasi admin) dan LPJ.
6. **Validasi:** nama wajib 2–100 karakter; email format valid bila diisi;
   phone pola nomor Indonesia bila diisi; alamat maks 500 karakter.
   Minimal salah satu kontak (email/phone) dianjurkan tapi tidak wajib
   (donatur anonim/"Hamba Allah" tetap bisa dicatat).
   ← keputusan: kontak wajib atau opsional?

## 4. Perubahan yang direncanakan

### Prisma
- Index unik parsial tidak didukung Prisma schema secara portabel;
  keunikan email/phone ditegakkan di aplikasi dalam transaksi
  (cek-lalu-tulis) + index biasa pada email/phone untuk pencarian.
  Tanpa kolom baru.

### API
- Zod schema create/patch/list; normalisasi email/phone sebelum simpan.
- Cek role per aksi; error generik, detail hanya di log server.
- GET daftar: tambah agregat totalVerified & donasiTerakhir per donatur.
- GET detail: profil + ringkasan + riwayat donasi terurut terbaru.
- DELETE: tolak 409 bila ada donasi terkait.

### UI
- Daftar: kolom total kontribusi & donasi terakhir, search tetap,
  state loading/kosong/error, tombol detail.
- Halaman detail baru `/donatur/[id]` + edit profil dari detail.
- Perbaiki lint react-hooks halaman donatur.

### Test
- Suite `test:donatur`: 401 tamu, 403 role tak berhak, validasi,
  duplikat email/phone 409, agregat benar, delete guard 409.
  Masuk `test:all` dan CI.

## 5. Acceptance criteria

- Tamu 401; OPERATOR/DONATUR tidak bisa membaca data kontak (sesuai
  keputusan 1) dan tidak bisa mutasi.
- Duplikat email/phone tertolak 409; nama sama tetap boleh.
- Total kontribusi = SUM donasi VERIFIED donatur tersebut.
- Donatur berriwayat tidak bisa dihapus; tanpa riwayat bisa.
- tsc bersih, lint halaman donatur bersih, test donatur hijau.

## 6. Di luar cakupan

- Akun login donatur (role DONATUR melihat riwayatnya sendiri),
  penggabungan (merge) donatur duplikat lama, notifikasi WhatsApp/email
  ke donatur — ide lanjutan setelah Menu 8/22.
