Saya ingin membangun aplikasi FULLSTACK RESPONSIVE untuk platform:

"PIPANISASI BAHAGIA"
Tagline: "Mengalirkan Air, Mengalirkan Pahala"

Aplikasi ini digunakan untuk mengelola kegiatan pipanisasi, pembuatan sumur, bantuan air bersih, donasi, proposal kegiatan, RAB, agenda, pengeluaran, dokumentasi, serta laporan pertanggungjawaban kepada donatur.

Gunakan gambar desain yang saya lampirkan sebagai REFERENSI UTAMA untuk visual design, layout, hierarchy, spacing, warna, card, table, sidebar, navbar, dan struktur halaman.

Jangan hanya membuat mockup/frontend. Bangun aplikasi FULLSTACK yang benar-benar berjalan dengan:

- Frontend responsive
- Backend/API
- Database
- Authentication
- Authorization / Role & Permission
- CRUD
- Upload file
- Upload gambar
- Manajemen donasi
- Manajemen kegiatan
- Manajemen RAB
- Manajemen pemasukan
- Manajemen pengeluaran
- Perhitungan saldo otomatis
- Dokumentasi kegiatan
- Laporan kegiatan
- Laporan keuangan
- Dashboard statistik
- Export dokumen
- Public web untuk transparansi kegiatan

==================================================
1. TECH STACK
==================================================

Gunakan stack modern dan maintainable.

Frontend:
- Next.js / React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- Recharts untuk chart
- React Hook Form
- Zod validation
- TanStack Table jika diperlukan

Backend:
- Next.js API / REST API
- TypeScript
- Prisma ORM

Database:
- PostgreSQL

Authentication:
- Auth.js / NextAuth
- Session based authentication
- Password hashing menggunakan bcrypt/argon2

Storage:
- Local storage untuk development
- Abstraction layer agar mudah dipindahkan ke S3-compatible storage

Deployment:
- Docker
- Docker Compose
- Nginx reverse proxy
- Production environment ready

==================================================
2. ROLE USER
==================================================

Implementasikan RBAC.

Role minimal:

1. SUPER ADMIN
   - Akses seluruh sistem
   - User management
   - Role management
   - System settings

2. ADMIN
   - Kelola kegiatan
   - Kelola proposal
   - Kelola RAB
   - Kelola keuangan
   - Kelola dokumentasi
   - Kelola laporan

3. BENDAHARA
   - Kelola dana masuk
   - Kelola pengeluaran
   - Kelola transaksi
   - Laporan keuangan

4. OPERATOR
   - Input kegiatan
   - Agenda
   - Dokumentasi
   - Update progress

5. DONATUR
   - Melihat kegiatan yang didukung
   - Riwayat donasi
   - Laporan kegiatan
   - Laporan penggunaan dana

6. PUBLIC
   - Tidak perlu login
   - Melihat kegiatan
   - Melihat progress
   - Melihat dokumentasi
   - Melihat laporan publik
   - Melihat kebutuhan dana

==================================================
3. MODUL UTAMA
==================================================

Buat modul berikut:

A. Dashboard

B. Proposal Kegiatan

C. Kegiatan Pipanisasi

D. RAB / Rencana Anggaran Biaya

E. Agenda Kegiatan

F. Dana Masuk / Donasi

G. Pengeluaran

H. Dokumentasi

I. Galeri

J. Laporan Keuangan

K. Laporan Pertanggungjawaban

L. Arsip Kegiatan

M. Download Dokumen

N. Donatur

O. User Management

P. Role & Permission

Q. Pengaturan Sistem

==================================================
4. DASHBOARD
==================================================

Dashboard harus menampilkan:

- Total kegiatan
- Kegiatan aktif
- Kegiatan selesai
- Total donasi
- Total pengeluaran
- Total saldo
- Total penerima manfaat
- Total titik pipanisasi
- Grafik dana masuk
- Grafik dana keluar
- Grafik kegiatan per bulan
- Kegiatan terbaru
- Donasi terbaru
- Pengeluaran terbaru

Gunakan card seperti desain referensi.

Dashboard harus responsive.

Desktop:
- Sidebar
- Top navigation
- Content area

Tablet:
- Sidebar collapse

Mobile:
- Sidebar menjadi drawer
- Bottom navigation atau hamburger menu
- Card menjadi single column

==================================================
5. MASTER KEGIATAN
==================================================

Entity utama:

Kegiatan

Field minimal:

id
kode_kegiatan
nama_kegiatan
slug
jenis_kegiatan
deskripsi
latar_belakang
tujuan
lokasi
alamat
desa
kecamatan
kabupaten
provinsi
latitude
longitude
tanggal_mulai
tanggal_selesai
status
target_dana
dana_terkumpul
total_pengeluaran
saldo
jumlah_penerima_manfaat
jumlah_masjid
jumlah_kk
panjang_pipa
sumber_air
created_at
updated_at

Status:

DRAFT
PROPOSAL
PENGGALANGAN_DANA
PELAKSANAAN
SELESAI
LAPORAN
ARSIP

==================================================
6. PROPOSAL KEGIATAN
==================================================

Buat halaman:

/proposal

Fitur:

- List proposal
- Search
- Filter
- Sort
- Pagination
- Tambah proposal
- Edit proposal
- Delete proposal
- Detail proposal
- Upload proposal PDF
- Download proposal
- Generate proposal

Isi proposal:

- Nama kegiatan
- Jenis kegiatan
- Latar belakang
- Tujuan
- Lokasi
- Penerima manfaat
- Jarak pipanisasi
- Jenis material
- Kebutuhan relawan
- RAB
- Potensi sumber dana

==================================================
7. RAB
==================================================

Buat modul RAB.

Entity:

rab
rab_items

Field:

RAB:
id
kegiatan_id
kode_rab
judul
total

RAB Item:
id
rab_id
nama_item
kategori
volume
satuan
harga_satuan
jumlah
keterangan

Perhitungan:

jumlah = volume × harga_satuan

total RAB = SUM(jumlah)

Kategori contoh:

- Material
- Transportasi
- Konsumsi
- Tenaga
- Peralatan
- Lain-lain

Tampilkan seperti tabel pada desain.

==================================================
8. DANA MASUK / DONASI
==================================================

Entity:

donasi

Field:

id
kegiatan_id
donatur_id
tanggal
nominal
metode
bank
rekening
bukti
status
keterangan
created_at

Metode:

TRANSFER
CASH
QRIS
OTHER

Status:

PENDING
VERIFIED
REJECTED

Hanya transaksi VERIFIED yang masuk ke saldo.

Hitung:

Total Dana Masuk =
SUM(donasi.nominal WHERE status = VERIFIED)

==================================================
9. PENGELUARAN
==================================================

Entity:

pengeluaran

Field:

id
kegiatan_id
tanggal
nomor_transaksi
kategori
deskripsi
nominal
vendor
bukti
status
keterangan

Kategori:

MATERIAL
TRANSPORTASI
KONSUMSI
TENAGA
OPERASIONAL
LAINNYA

Perhitungan:

Total Dana Keluar =
SUM(pengeluaran.nominal WHERE status = VERIFIED)

Saldo:

saldo =
total_dana_masuk - total_dana_keluar

Saldo harus dihitung otomatis dan tidak boleh diinput manual.

==================================================
10. VALIDASI KEUANGAN
==================================================

Sistem harus mencegah:

Pengeluaran > saldo tersedia

Tetapi admin dapat memiliki permission khusus:

ALLOW_NEGATIVE_BALANCE

Jika tidak memiliki permission tersebut:

tolak transaksi dan tampilkan warning.

==================================================
11. DETAIL KEGIATAN
==================================================

Buat halaman:

/kegiatan/[slug]

Layout:

Header:
- Nama kegiatan
- status
- lokasi
- tanggal

Summary:

- Dana terkumpul
- Dana digunakan
- Saldo
- Progress
- Penerima manfaat

Tabs:

1. Ringkasan
2. Proposal
3. RAB
4. Dana Masuk
5. Pengeluaran
6. Agenda
7. Dokumentasi
8. Laporan
9. Donatur

==================================================
12. HALAMAN LAPORAN
==================================================

Buat halaman seperti desain yang saya lampirkan:

"Laporan Pertanggungjawaban Donasi"

Header:

Pipanisasi Bahagia

Dropdown:

PB #31 - Dukuh Candi Krikil, Penggung, Boyolali

Summary cards:

Total Dana Masuk
Total Dana Keluar
Saldo Akhir
Tanggal Kegiatan

Kemudian:

Section 1:
Proposal Pipanisasi Bahagia #31

Section 2:
Laporan Keuangan

Tampilkan:

Dana Masuk

No
Sumber Dana
Jumlah

Dana Keluar

No
Pengeluaran
Jumlah

Kemudian:

Saldo:

Dana Masuk - Dana Keluar = Saldo

Kemudian:

Ucapan terima kasih

Note

==================================================
13. AGENDA
==================================================

Entity:

agenda

Field:

id
kegiatan_id
judul
tanggal
waktu_mulai
waktu_selesai
lokasi
deskripsi
status
penanggung_jawab

Tampilan:

Calendar
List agenda
Timeline

==================================================
14. DOKUMENTASI
==================================================

Entity:

dokumentasi

Field:

id
kegiatan_id
judul
deskripsi
file
thumbnail
tanggal
kategori
caption

Kategori:

SURVEY
PELAKSANAAN
MATERIAL
PENYALURAN
SELESAI

Buat:

- Gallery grid
- Lightbox
- Upload multiple image
- Delete image
- Edit caption
- Filter kategori

==================================================
15. GALERI PUBLIC
==================================================

Public page:

/galeri

Tampilkan:

- Foto kegiatan
- Nama kegiatan
- Lokasi
- Tanggal

Klik foto:

- Lightbox
- Detail kegiatan

==================================================
16. PUBLIC WEBSITE
==================================================

Buat public-facing website:

/

Navbar:

Logo Pipanisasi Bahagia

Menu:

Beranda
Tentang Kami
Kegiatan
Laporan
Galeri
Donasi
Kontak

Hero section:

"Air Bersih untuk Semua"

CTA:

"Donasi Sekarang"
"Lihat Kegiatan"

Section:

- Kegiatan terbaru
- Kegiatan aktif
- Progress donasi
- Statistik
- Dokumentasi
- Laporan terbaru

==================================================
17. PUBLIC DETAIL KEGIATAN
==================================================

URL:

/kegiatan/[slug]

Public dapat melihat:

- Nama kegiatan
- Lokasi
- Deskripsi
- Progress
- Target dana
- Dana terkumpul
- Jumlah penerima manfaat
- Dokumentasi
- RAB ringkasan
- Laporan keuangan
- Update kegiatan

Progress bar:

dana terkumpul / target dana × 100

Jangan menampilkan data sensitif internal.

==================================================
18. DONASI PUBLIC
==================================================

Buat halaman:

/donasi

User dapat:

- Memilih kegiatan
- Input nama
- Email
- Nomor WhatsApp
- Nominal
- Metode pembayaran
- Upload bukti transfer

Buat halaman:

/donasi/success

Menampilkan:

Nomor transaksi
Nominal
Kegiatan
Status

==================================================
19. DATABASE
==================================================

Buat database relational yang normal.

Minimal tabel:

users
roles
permissions
role_permissions
user_roles

kegiatan
proposal
rab
rab_items

donatur
donasi

pengeluaran

agenda

dokumentasi

laporan

laporan_items

notifications

activity_logs

media

settings

Gunakan:

Primary Key:
UUID

Foreign Key:
relational integrity

created_at
updated_at

soft delete bila diperlukan.

==================================================
20. API
==================================================

Buat REST API.

Contoh:

GET /api/kegiatan
POST /api/kegiatan
GET /api/kegiatan/:id
PUT /api/kegiatan/:id
DELETE /api/kegiatan/:id

GET /api/donasi
POST /api/donasi

GET /api/pengeluaran
POST /api/pengeluaran

GET /api/rab
POST /api/rab

GET /api/agenda
POST /api/agenda

GET /api/dokumentasi
POST /api/dokumentasi

GET /api/laporan/:id

Semua endpoint harus:

- Authentication
- Authorization
- Validation
- Error handling
- Pagination
- Filtering
- Sorting

==================================================
21. AUDIT LOG
==================================================

Semua transaksi penting harus dicatat.

Contoh:

USER_LOGIN
CREATE_KEGIATAN
UPDATE_KEGIATAN
DELETE_KEGIATAN

CREATE_DONASI
VERIFY_DONASI

CREATE_PENGELUARAN
VERIFY_PENGELUARAN

CREATE_RAB
UPDATE_RAB

LOG harus menyimpan:

user_id
action
entity
entity_id
old_data
new_data
ip_address
user_agent
created_at

==================================================
22. FILE UPLOAD
==================================================

Support:

PDF
JPG
JPEG
PNG
WEBP

Validasi:

- MIME type
- extension
- file size

Generate:

- thumbnail
- optimized image

Untuk dokumen:

- proposal PDF
- bukti transfer
- nota
- laporan

==================================================
23. EXPORT
==================================================

Implementasikan:

Export Excel
Export PDF
Print

Untuk:

- RAB
- Dana masuk
- Pengeluaran
- Laporan keuangan
- Laporan pertanggungjawaban

PDF laporan harus memiliki:

Logo
Nama lembaga
Nama kegiatan
Tanggal
Ringkasan
Tabel keuangan
Saldo
Dokumentasi

==================================================
24. UI / UX
==================================================

Gunakan desain pada gambar sebagai acuan.

Karakter desain:

- Professional
- Clean
- Modern
- Islamic social organization
- Humanitarian
- Trustworthy

Warna utama:

Dark teal / hijau tua

Warna sekunder:

Teal
Green
Blue
Orange
Purple

Gunakan:

rounded cards
soft shadow
clean table
badge
progress bar
icon
responsive spacing

Jangan membuat UI terlalu ramai.

Prioritaskan readability dan transparency.

==================================================
25. RESPONSIVE MOBILE
==================================================

Ini WAJIB.

Desktop:
- Sidebar fixed
- Top navbar
- Content 3-column/2-column bila diperlukan

Tablet:
- Sidebar collapse
- Grid menyesuaikan

Mobile:

Width:
320px - 768px

Semua komponen harus responsive.

Table yang terlalu lebar:

ubah menjadi:

- horizontal scroll
atau
- card layout

Dashboard:

desktop:

4 card

mobile:

2 × 2 atau 1 column

Form:

desktop:
2 column

mobile:
1 column

Sidebar:

desktop:
fixed

mobile:
drawer

Navbar:

mobile:
hamburger
logo
profile

==================================================
26. MOBILE BOTTOM NAVIGATION
==================================================

Untuk authenticated mobile user, gunakan bottom navigation:

Dashboard
Kegiatan
Keuangan
Laporan
Menu

==================================================
27. SECURITY
==================================================

Implement:

- CSRF protection
- Authentication
- Authorization
- Rate limiting
- Input validation
- SQL injection protection
- XSS protection
- Secure headers
- Password hashing
- File upload validation
- Access control
- Audit logging

Jangan expose:

- password
- token
- secret
- private configuration

==================================================
28. NOTIFICATION
==================================================

Sediakan notification system.

Event:

- Donasi masuk
- Donasi diverifikasi
- Pengeluaran dibuat
- Pengeluaran diverifikasi
- Kegiatan selesai
- Laporan selesai

Notification channel:

- In-app
- Email

WhatsApp dibuat abstraction/service layer agar dapat diintegrasikan dengan gateway WhatsApp di masa depan.

==================================================
29. SEARCH & FILTER
==================================================

Semua list utama harus memiliki:

Search
Filter
Sort
Pagination

Kegiatan:

- status
- lokasi
- tanggal

Donasi:

- kegiatan
- tanggal
- status
- nominal

Pengeluaran:

- kategori
- tanggal
- status

==================================================
30. SEO PUBLIC WEBSITE
==================================================

Implement:

- Metadata
- OpenGraph
- Twitter Card
- Sitemap
- Robots.txt
- SEO-friendly slug
- Structured data bila diperlukan

==================================================
31. PERFORMANCE
==================================================

Prioritaskan:

- Server-side rendering
- Lazy loading
- Image optimization
- Pagination
- Database indexing
- Query optimization
- Caching
- Avoid N+1 query

==================================================
32. PROJECT STRUCTURE
==================================================

Gunakan struktur yang scalable.

Pisahkan:

components
features
services
repositories
lib
types
schemas
api
database
hooks
utils

Jangan memasukkan semua logic ke satu file.

Business logic harus dipisahkan dari UI.

==================================================
33. SEED DATABASE
==================================================

Buat seed data realistic:

Users:
admin@example.com
bendahara@example.com
operator@example.com

Contoh kegiatan:

PB #31
Dukuh Candi Krikil
Penggung
Boyolali

Dana masuk:

MT Al Iman
Dekap
iRoom
SMB
Jamillah SAHL
Al Furqon
GSM repair group
Al Hidayah Sragen

Dana keluar:

17 roll pipa
Coupler reducer
Santunan sembako
Masakan kambing
Air mineral
MMT

Gunakan data dummy yang realistis.

==================================================
34. DESIGN REFERENCE
==================================================

Desain screenshot yang saya lampirkan adalah referensi visual utama.

Pertahankan konsep:

- sidebar kiri
- top navigation
- dark teal header
- content white
- card statistik
- tabel keuangan
- summary cards
- proposal panel
- laporan keuangan panel
- footer

Namun jangan hanya meng-copy screenshot secara statis.

Semua data harus berasal dari database/API.

Contoh:

"Rp 44.650.000"

harus berasal dari:

SUM(donasi)

"Rp 38.612.000"

harus berasal dari:

SUM(pengeluaran)

"Rp 6.038.000"

harus dihitung:

44.650.000 - 38.612.000

==================================================
35. DEVELOPMENT REQUIREMENT
==================================================

Buat aplikasi secara incremental.

Tahap 1:
Setup project
Database
Authentication
RBAC

Tahap 2:
Master kegiatan
Proposal
RAB

Tahap 3:
Donasi
Dana masuk
Pengeluaran

Tahap 4:
Agenda
Dokumentasi
Galeri

Tahap 5:
Laporan
Export PDF
Export Excel

Tahap 6:
Public website
Public laporan
Public kegiatan

Tahap 7:
Dashboard
Analytics
Notification

Tahap 8:
Security
Performance
Testing

==================================================
36. TESTING
==================================================

Buat:

Unit test
Integration test
API test
Authentication test
Authorization test
Financial calculation test

Critical test:

Jika dana masuk:

44.650.000

dan dana keluar:

38.612.000

maka saldo harus:

6.038.000

Pastikan perhitungan menggunakan decimal/money-safe calculation dan tidak menggunakan floating point secara sembarangan.

==================================================
37. FINAL OUTPUT
==================================================

Saya ingin hasil akhirnya berupa aplikasi yang:

- Bisa dijalankan secara lokal
- Bisa menggunakan Docker
- Memiliki database
- Memiliki migration
- Memiliki seed
- Memiliki authentication
- Memiliki role permission
- Memiliki CRUD lengkap
- Memiliki API
- Memiliki upload file
- Memiliki dashboard
- Memiliki laporan keuangan
- Memiliki laporan pertanggungjawaban
- Responsive desktop/tablet/mobile
- Memiliki public website
- Memiliki dokumentasi kegiatan
- Memiliki export PDF
- Memiliki export Excel
- Production-ready

Jangan membuat data hardcoded.

Jangan membuat tombol yang tidak berfungsi.

Semua tombol CRUD harus terhubung ke backend.

Semua angka keuangan harus berasal dari database.

Semua perhitungan saldo harus otomatis.

Buat empty state, loading state, error state, validation state, dan success notification.

Gunakan Bahasa Indonesia pada UI.

Gunakan format Rupiah:
Rp 44.650.000

Gunakan format tanggal Indonesia:
23 Agustus 2026

Mulai dengan membuat arsitektur aplikasi, schema database, folder structure, dan dependency list sebelum mengimplementasikan halaman.