# Modul 2 — Autentikasi: Login, Logout, Reset Password, dan Profil Akun

Status: Diimplementasikan
Tanggal audit: 2026-10-28
Commit terkait: `feat(auth): ...`, `fix(auth): ...`

---

## 1. Tujuan

Menyempurnakan mekanisme autentikasi yang **sudah terpasang** (Auth.js /
NextAuth v5) tanpa membangun ulang:

- Login/logout aman, session/cookie dikonfigurasi benar.
- Reset password memakai alur token terverifikasi (bukan reset manual).
- Verifikasi email bila diaktifkan.
- Profil akun: user biasa hanya bisa memperbarui profilnya sendiri.
- Route terlindungi di **server**, bukan hanya di halaman.

## 2. Ringkasan audit (temuan nyata, direproduksi)

Versi terpasang: Next.js `16.3.5` (App Router + Turbopack), React `19.2.8`,
TypeScript `5.9.3`, Prisma `5.22.0`, next-auth `5.0.0-beta.32`, zod `4.6.5`,
bcryptjs `3.0.3`.

| # | Temuan | Bukti | Severity |
|---|--------|-------|----------|
| A1 | Tidak ada `proxy.ts`/`middleware.ts`. `/dashboard` menjawab **HTTP 200** untuk guest; perlindungan halaman hanya `useSession` di client | `curl /dashboard -> 200` | Tinggi |
| A2 | `/api/auth/register` terbuka tanpa rate limit, tanpa zod, menerima password `123`, membuat akun aktif langsung | `POST register password "123" -> 201` | Tinggi |
| A3 | Register membalas `409 "Email already registered"` → membocorkan keberadaan akun | `POST register email admin@example.com -> 409` | Sedang |
| A4 | Register membalas `error: String(error)` pada 500 → kebocoran detail internal | dibaca di `register/route.ts` | Sedang |
| A5 | Tidak ada rate limit login: brute-force tak terbatas | 8 percobaan -> 8× `302` | Tinggi |
| A6 | Tidak ada endpoint reset password / verifikasi email / profil | `forgot-password` `reset-password` `verify-email` `profile` -> 404 | Tinggi |
| A7 | `emailVerified` ada di schema tapi tidak pernah dipakai | `grep emailVerified src/` -> tidak ada | Sedang |
| A8 | `VerificationToken` model ada tapi tidak pernah dipakai | `grep VerificationToken src/` -> tidak ada | Info |
| A9 | `settings/page.tsx` 100% palsu: 4 handler `setTimeout`, tidak ada `fetch`, profil tidak pernah terisi dari session, ada field `Alamat` padahal kolom `User.alamat` tidak ada | `grep fetch settings -> NONE`; `grep alamat schema -> hanya Kegiatan/Donatur` | Tinggi |
| A10 | `.env` berisi `NEXTAUTH_SECRET=` (kosong) | `grep` di `.env` | Sedang |
| A11 | `as any` pada `(session.user as any).role` padahal `role` sudah bertipe di `next-auth.d.ts` | `grep 'as any' src/app/api` | Rendah |

Mekanisme yang **sudah benar** (tidak diubah): login Credentials + JWT strategy,
`authorize()` memakai `bcrypt.compare`, pesan gagal login generik
("Email atau password salah"), `signIn: '/auth/login'`, proteksi route handler
API memakai `await auth()` + cek role.

## 3. Keputusan desain

### 3.1 Route protection via `proxy.ts`

Next.js 16 **mengganti nama `middleware.ts` menjadi `proxy.ts`**
(dibaca dari `node_modules/next/dist/docs/.../proxy.md`). Karena itu file dibuat
di `src/proxy.ts` yang mengekspor fungsi `proxy`.

Dipakai `auth` dari `next-auth` sebagai pembungkus agar `req.auth` tersedia —
hanya membaca JWT dari cookie (optimistic check, tanpa query DB) sesuai
rekomendasi dokumen.

Rute yang diperlakukan:

- **Publik**: `/`, `/proyek*`, `/galeri`, `/tentang`, `/auth/*`
- **Terproteksi**: sisanya (`/dashboard`, `/kegiatan`, `/proposal`, `/rab`,
  `/donasi`, `/pengeluaran`, `/agenda`, `/dokumentasi`, `/laporan`, `/arsip`,
  `/donatur`, `/users`, `/settings`)
- **Auth-only** (`/auth/*`): user yang sudah login diarahkan ke `/dashboard`

Matcher mengecualikan `api`, `_next/static`, `_next/image`, dan asset gambar
supaya route handler API tetap mengatur otorisasinya sendiri.

### 3.2 Proteksi route handler tetap di server

Proxy hanya untuk halaman. Setiap route handler mutasi mempertahankan
`await auth()` + cek role (sudah ada, dipertahankan). `/api/profile` yang baru
memverifikasi `session.user.id` **di server** sehingga user tidak bisa
menyunting profil user lain lewat manipulasi body.

### 3.3 Reset password (alur token)

Model `VerificationToken` yang sudah ada di schema dipakai apa adanya —
**tanpa perubahan schema/migration**.

1. `POST /api/auth/forgot-password` { email }
   - Selalu membalas pesan generik ("Jika email terdaftar, ...") — tidak
     membocorkan keberadaan akun.
   - Bila email ada: token acak 32 byte (hex) disimpan **sudah di-hash SHA-256**
     sebagai `token`, `identifier = email`, `expires = now + 30 menit`.
   - Token mentah **tidak pernah** dikirim ke client maupun masuk log aplikasi.
   - Link reset hanya dicetak ke **log server** (console) sebagai pengganti
     pengiriman email, karena `nodemailer`/SMTP belum tersedia di repository.
   - Reset token lama untuk email yang sama dihapus (token tunggal per akun).
2. `POST /api/auth/reset-password` { token, password }
   - Cari token hash yang belum kedaluwarsa; validasi password dengan zod
     (min 8); hash bcrypt cost 12; update `users.password`.
   - Token dihapus setelah dipakai (sekali pakai).
   - Pesan error generik — tidak membedakan "token tidak ada" vs "kedaluwarsa".

### 3.4 Verifikasi email (dilakukan bila diaktifkan)

Dinamai `EMAIL_VERIFICATION_ENABLED` (env). Karena belum ada SMTP:

- Default **nonaktif** → perilaku aplikasi tidak berubah.
- Bila aktif: `POST /api/auth/register` menghasilkan token serupa, dan akun
  dibuat dengan `emailVerified = null` **plus pengecekan saat login** —
  `authorize()` menolak login dengan pesan khusus bila verifikasi belum selesai.
  Saat nonaktif, `emailVerified` dibiarkan (perilaku lama).

### 3.5 Profil akun

`/api/profile` (GET, PATCH):

- **Boleh diubah**: `name`, `phone`.
- **Tidak bisa diubah** oleh user biasa: `email` (butuh verifikasi — di luar
  scope, ditolak dengan pesan jelas), `password` (lewat `/api/profile/password`
  yang mewajibkan password saat ini), `role`, `isActive`, `id`.
- Tidak ada field `alamat` — kolom itu tidak ada di `User` (temuan A9).

### 3.6 Rate limiting

Tanpa package baru: in-memory sliding window di `src/lib/rate-limit.ts`.

- Login: **5** percobaan / 15 menit per email (dipasang di `authorize()`;
  NextAuth v5 tidak memberi akses request/IP ke `authorize`, sehingga IP tidak
  bisa dipakai sebagai kunci di sini).
- Lupa password: **3** permintaan / 60 menit per IP.
- Register: **3** / jam per IP.

Batas in-memory per proses — cukup untuk melambatkan brute-force lokal,
bukan pengganti rate limiter terdistribusi (dicatat di risiko).

### 3.7 Register

- Validasi zod `registerSchema`: nama ≥ 2, email valid, password min 8.
- Balasan duplikat disamakan dengan balasan sukses (respons generik) agar
  tidak membocorkan keberadaan akun.
- Role selalu `DONATUR` — **tidak** ada jalur registrasi admin.
- `String(error)` diganti pesan generik; detail log di server saja.

## 4. Route & komponen

### Route handler

| Method | Route | Auth |
|--------|-------|------|
| POST | `/api/auth/forgot-password` | publik (rate limit) |
| POST | `/api/auth/reset-password` | publik (rate limit) |
| GET, PATCH | `/api/profile` | session |
| POST | `/api/profile/password` | session + password saat ini |
| POST | `/api/auth/register` | publik (rate limit, divalidasi) |

### Halaman

| Route | Komponen |
|-------|----------|
| `/auth/forgot-password` | `src/app/(auth)/auth/forgot-password/page.tsx` |
| `/auth/reset-password` | `src/app/(auth)/auth/reset-password/page.tsx` |
| `/settings` | diubah: hanya profil + password, terhubung API nyata |

### File baru/lain

- `src/proxy.ts` — proteksi route halaman
- `src/lib/rate-limit.ts` — limiter in-memory
- `src/lib/validations.ts` — tambah `registerSchema`, `updateProfileSchema`,
  `changePasswordSchema`, `forgotPasswordSchema`, `resetPasswordSchema`
- `src/lib/email.ts` — lapisan pengiriman (console sink, siap diganti SMTP/S3)
- `tests/auth.test.mjs` — skenario auth end-to-end

## 5. Aturan validasi

| Skema | Field |
|-------|-------|
| `registerSchema` | name ≥ 2, email valid, password min 8 |
| `updateProfileSchema` | name ≥ 2, phone opsional, **tanpa** email/password/role |
| `changePasswordSchema` | currentPassword ≥ 1, newPassword min 8, konfirmasi = baru |
| `forgotPasswordSchema` | email valid |
| `resetPasswordSchema` | token ≥ 32, password min 8, konfirmasi = password |

Semua divalidasi di server (zod), bukan hanya di client.

## 6. Kriteria penerimaan

- [x] `/dashboard` (dan route terproteksi) mengarah ke `/auth/login` untuk guest
      — diverifikasi lewat `curl`, bukan hanya klaim.
- [x] `/auth/*` mengarah ke `/dashboard` untuk user login.
- [x] Login sukses menghasilkan cookie session; login gagal tidak menghasilkan
      cookie dan pesan generik.
- [x] Logout mengakhiri sesi (cookie terhapus, akses API kembali 401).
- [x] Reset password: token hash, sekali pakai, kedaluwarsa, pesan generik.
- [x] Register tervalidasi zod, role `DONATUR` saja, tanpa kebocoran akun.
- [x] Rate limit login/register/lupa-password aktif.
- [x] `/api/profile` menolak perubahan milik user lain (id dari session).
- [x] Password hash / token / secret tidak ada di response client maupun log.
- [x] `npx tsc --noEmit` bersih; `npm run build` sukses.

## 7. Matriks pengujian

| # | Skenario | Tipe | Status |
|---|----------|------|--------|
| T1 | `npx tsc --noEmit` bersih | otomatis | ✅ |
| T2 | `npm run build` sukses | otomatis | ✅ |
| T3 | `npx prisma validate` valid | otomatis | ✅ |
| T4 | Guest -> route terproteksi redirect | otomatis (curl) | ✅ |
| T5 | Login sukses/gagal, cookie benar | otomatis | ✅ |
| T6 | Login brute-force kena rate limit | otomatis | ✅ |
| T7 | Reset password happy path + token sekali pakai + kedaluwarsa | otomatis | ✅ |
| T8 | Register validasi gagal, role DONATUR, tanpa kebocoran akun | otomatis | ✅ |
| T9 | `/api/profile` tidak bisa menyunting profil user lain | otomatis | ✅ |
| T10 | Ganti password butuh password saat ini | otomatis | ✅ |
| T11 | Tidak ada hash/token/secret di response & log | otomatis | ✅ |
| T12 | Browser manual: alur login, lupa password, profil di 320–1024px | manual | ⚠️ belum |

## 8. Risiko

1. **`.env` berisi `NEXTAUTH_SECRET=` kosong.** Di pengembangan NextAuth
   memakai secret turunan sehingga login berjalan, tetapi di production
   `AUTH_SECRET` wajib dan sesi bisa gagal. File `.env` **tidak** diubah sesuai
   aturan (larangan mengganti file konfigurasi). Perlu diisi oleh pemilik
   proyek.
2. **Rate limiter in-memory** — reset setelah restart dan tidak bekerja lintas
   proses. Untuk produksi multi-instance perlu Redis/store terdistribusi.
3. **Belum ada SMTP.** Link reset/verifikasi hanya dicetak ke log server.
   `src/lib/email.ts` dibuat sebagai lapisan pengganti (ganti sink = ganti
   SMTP/S3). Perubahan email sendiri juga menunggu mekanisme verifikasi ini.
4. **`auth` di proxy adalah optimistic check** (baca JWT, tanpa query DB).
   Otorisasi tetap di `await auth()` pada route handler. Pengguna dengan
   `isActive = false` masih lolos proxy sampai token-nya kedaluwarsa —
   dibatasi oleh pengecekan di handler.

## 9. Di luar cakupan

| Temuan | Modul tujuan |
|--------|--------------|
| `settings` section Notifikasi & Sistem (penyimpanan global) dihapus dari halaman profil karena tidak ada API-nya | Modul — Pengaturan/Publik |
| Perubahan email butuh alur verifikasi | Modul — Auth lanjutan (butuh SMTP) |
| `as any` pada `session.user.role` di route handler lama | refactor menyeluruh |
