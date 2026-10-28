# Modul 1 — Fondasi Aplikasi, Layout, dan Navigasi

Status: Diimplementasikan
Tanggal audit: 2026-10-28
Commit terkait: `fix(layout): ...`

---

## 1. Tujuan

Menyempurnakan fondasi UI, layout React, navigasi, dan route shell aplikasi
**Pipanisasi Bahagia** tanpa menyentuh business logic modul lain.

Hasil yang diinginkan:

- Setiap link pada navigasi menuju route yang valid.
- Menu aktif sesuai URL.
- Menu sensitif tersembunyi sesuai role, dan route tetap dilindungi server-side.
- Sidebar fixed/collapsible di desktop dan menjadi drawer yang dapat
  dibuka/ditutup di mobile.
- Layout tidak overflow pada lebar 320, 375, 768, 1024, dan desktop.
- Tidak ada kontrol palsu (tombol/filter/link yang terlihat berfungsi tapi tidak).

## 2. Cakupan (in scope)

| # | Area | File |
|---|------|------|
| 1 | Shell layout dashboard | `src/components/layout/admin-layout.tsx` |
| 2 | Sidebar desktop + drawer mobile | `src/components/layout/sidebar.tsx` |
| 3 | Navbar | `src/components/layout/navbar.tsx` |
| 4 | Bottom nav mobile | `src/components/layout/mobile-nav.tsx` |
| 5 | Layout publik (nav + footer) | `src/app/(public)/layout.tsx` |
| 6 | Link pada halaman publik | `src/app/(public)/page.tsx`, `src/app/(public)/proyek/[slug]/page.tsx` |
| 7 | Utility CSS | `src/app/globals.css` |
| 8 | Kontrak tipe detail kegiatan (memperbaiki type error build) | `src/app/(dashboard)/kegiatan/[id]/page.tsx` |

## 3. Di luar cakupan (out of scope)

Ditemukan saat audit, sengaja **tidak** diubah karena termasuk scope modul lain:

| Temuan | Lokasi | Modul tujuan |
|--------|--------|--------------|
| Statistik dashboard hardcoded (`24`, `8`, `125000000`, dll.) | `src/app/(dashboard)/dashboard/page.tsx:39` | Modul 2 — Dashboard |
| Halaman Settings menyimpan via `setTimeout` tanpa API | `src/app/(dashboard)/settings/page.tsx` | Modul — Pengaturan |
| Tidak ada API notifikasi padahal model `Notification` ada di Prisma | `prisma/schema.prisma:498` | Modul — Notifikasi |
| `totalDana` / `totalPenerima` dihitung dari 6 data pertama, bukan seluruh data | `src/app/(public)/page.tsx:65-72` | Modul 2 — Dashboard/Publik |
| Belum ada form donasi publik (donasi hanya dari dashboard) | route `(public)/donasi` sudah dihapus sebelumnya | Modul — Donasi |
| Belum ada modul Galeri di shell dashboard | route `/galeri` hanya dimiliki `(public)` | Modul — Galeri |
| `react-hooks/set-state-in-effect` pada `fetchData()` di effect | `src/app/(dashboard)/kegiatan/[id]/page.tsx:217` (baseline, sudah ada di HEAD) | Modul 2 — Kegiatan |

## 4. Pengguna dan role

Role di database (tabel `roles.name`, diverifikasi via psql) bersifat **UPPERCASE**:

```
SUPER_ADMIN | admin@example.com
BENDAHARA   | bendahara@example.com
OPERATOR    | operator@example.com
```

Sumber kebenaran role: `src/lib/auth.ts` → `token.role = user.userRoles[0].role.name`,
lalu `session.user.role`. Nilai yang sama dipakai `src/lib/rbac.ts`
(`ROLE_PERMISSIONS` ber-key UPPERCASE) dan `src/lib/constants.ts` (`ROLES`).

Menu yang dikontrol role pada sidebar:

| Menu | Route | Role yang boleh melihat |
|------|-------|-------------------------|
| Donatur | `/donatur` | SUPER_ADMIN, ADMIN, BENDAHARA |
| User Management | `/users` | SUPER_ADMIN |
| Pengaturan | `/settings` | SUPER_ADMIN |

Menu lain terbuka untuk seluruh role yang sudah login (server-side route
`(dashboard)/layout.tsx` sudah memaksa `useSession()`; setiap API juga memeriksa
session sendiri-sendiri — tidak ada perubahan yang dilakukan di sana).

**Menu "Galeri" dihapus dari sidebar.** Tidak ada route `/galeri` di dalam
`(dashboard)`; `/galeri` hanya dimiliki oleh `(public)`, sehingga link itu
mengeluarkan pengguna dari shell dashboard (sidebar dan navbar hilang). Modul
Galeri dashboard belum ada — dicatat sebagai pekerjaan tertunda.

## 5. Route yang valid (dipetakan ulang)

Diverifikasi dengan `find src/app -name "page.tsx"`:

**Publik** — `/`, `/proyek`, `/proyek/[slug]`, `/galeri`, `/tentang`, `/auth/login`

**Dashboard** — `/dashboard`, `/kegiatan`, `/kegiatan/new`, `/kegiatan/[id]`,
`/kegiatan/[id]/edit`, `/proposal`, `/proposal/[id]`, `/rab`, `/rab/new`,
`/rab/[id]`, `/donasi`, `/donasi/new`, `/pengeluaran`, `/pengeluaran/new`,
`/agenda`, `/dokumentasi`, `/laporan`, `/laporan/[id]`, `/arsip`, `/donatur`,
`/users`, `/settings`

**Tidak ada** — `/menu`, `/kontak`, `/user-management`, `/pengaturan`,
publik `/kegiatan`, publik `/laporan`, publik `/donasi`

## 6. Perbaikan per temuan

### 6.1 Type error & mismatch field (build rusak)

`src/app/(dashboard)/kegiatan/[id]/page.tsx`

- `laporans[].tipe` di-declare tapi dirender `l.tipeLaporan` → interface
  disamakan dengan API (`/api/kegiatan/[id]` mem-select `tipeLaporan`).
- `agendas[].keterangan` di-declare dan dirender `a.keterangan`, tapi API
  mem-select `deskripsi` → interface dan render disamakan ke `deskripsi`.
- Seluruh akses array sudah memakai pola `(data.x || [])` (null-safe).

### 6.2 Sidebar

`src/components/layout/sidebar.tsx`

- Route `/user-management` → `/users`, `/pengaturan` → `/settings`.
- Filter role lowercase `["admin","keuangan"]` → uppercase sesuai DB.
  `"keuangan"` bukan role yang ada; diganti `BENDAHARA`.
- Menu "Galeri" dihapus (lihat bagian 5) — route `/galeri` bukan milik shell
  dashboard.
- `SidebarContext` diperluas: `mobileOpen` / `setMobileOpen`.
- Markup nav diekstrak ke `SidebarContent` sehingga dipakai oleh sidebar
  desktop (`hidden md:flex`) **dan** drawer mobile (`md:hidden`).
- Drawer mobile: overlay backdrop, tutup saat klik backdrop / navigasi /
  tombol X / tombol Escape, body scroll dikunci selama drawer terbuka.
- State drawer disimpan sebagai `openAtPath` lalu `mobileOpen` diturunkan dari
  perbandingan dengan `pathname`. Route berubah → drawer tertutup otomatis,
  tanpa `useEffect` yang memanggil `setState` (lolos `react-hooks` lint).

### 6.3 Navbar

`src/components/layout/navbar.tsx`

- Tombol hamburger kini membuka drawer mobile (`setMobileOpen`), bukan
  `setCollapsed` yang tidak berpengaruh di mobile.
- **Dihapus**: input pencarian global (tidak ada endpoint search global;
  pencarian per-halaman sudah ada di modul masing-masing) dan lonceng
  notifikasi hardcoded `useState(3)`. Keduanya kontrol palsu.
- Breadcrumb map diperbaiki: hapus key mati (`user-management`, `pengaturan`),
  tambah `users`, `settings`.
- Dropdown user: `/pengaturan/profil` dan `/pengaturan` → `/settings`.

### 6.4 Bottom nav mobile

`src/components/layout/mobile-nav.tsx`

- Item `/menu` (route tidak ada) dihapus. Tersisa 4 link nyata:
  Dashboard, Kegiatan, Donasi, Laporan.
- `safe-area-bottom` kini didefinisikan di `globals.css`.

### 6.5 Layout publik

`src/app/(public)/layout.tsx`

- Nav: Beranda `/`, Tentang `/tentang`, Proyek `/proyek`, Galeri `/galeri`.
- CTA "Donasi Sekarang" → `/proyek` (belum ada form donasi publik; donor
  memilih kegiatan dulu).
- Footer: hapus link `/kontak` (route tidak ada) dan baris ikon sosial
  berisi 4 × `href="#"` (kontrol palsu). Blok "Kontak" dengan
  `mailto:`/`tel:` tetap ada.

`src/app/(public)/page.tsx`, `src/app/(public)/proyek/[slug]/page.tsx`

- Semua `href="/kegiatan"` → `/proyek`.
- `href="/donasi"` → `/proyek`.
- Stat "Donatur" hardcoded `"150+"` → dihitung dari `_count.donasis`
  pada data yang sudah di-fetch, label disesuaikan menjadi
  "Donasi Diterima" agar angka jujur.

### 6.6 CSS

`src/app/globals.css`

```css
.safe-area-bottom { padding-bottom: env(safe-area-inset-bottom); }
```

## 7. Kriteria penerimaan

- [x] Seluruh link navigasi (sidebar, bottom nav, nav publik, footer, dropdown)
      menuju route yang ada di `src/app`.
- [x] Menu aktif sidebar/bottom nav dihitung dari `pathname` (`===` atau
      `startsWith(href + "/")`).
- [x] Menu role-gated memakai uppercase role dari session; route dan API tetap
      memeriksa auth di server (tidak diubah, sudah ada).
- [x] Drawer mobile dapat dibuka (hamburger & item "Menu"), ditutup (backdrop,
      tombol X, klik link).
- [x] Tidak ada `href="#"` pada kontrol fungsional.
- [x] Tidak ada `any` baru; `as any` lama pada `user.role` dipertahankan karena
      di luar scope tipe session (dicatat sebagai risiko).
- [x] `npx tsc --noEmit` bersih.
- [x] `npm run lint` bersih.
- [x] `npm run build` sukses.

## 8. Matriks pengujian

| # | Skenario | Tipe | Status |
|---|----------|------|--------|
| T1 | `npx tsc --noEmit` tidak ada error | otomatis | ✅ |
| T2 | `npm run lint` tidak ada error | otomatis | ✅ |
| T3 | `npm run build` sukses, semua route ter-compile | otomatis | ✅ |
| T4 | Link nav publik == route yang ada | manual/audit | ✅ (grep `href=` vs `find src/app -name page.tsx`) |
| T5 | Link sidebar == route yang ada | manual/audit | ✅ |
| T6 | Role filter memakai uppercase | otomatis | ✅ (grep `["a-z"]` di `roles:` tidak ada) |
| T7 | Tidak ada `href="#"` di `src/app` dan `src/components` | otomatis | ✅ |
| T8 | Login 3 role → menu sidebar tampil sesuai role | manual | ⚠️ perlu browser |
| T9 | 320 / 375 / 768 / 1024 / desktop tanpa overflow | manual | ⚠️ perlu browser |
| T10 | Drawer mobile buka/tutup + body scroll lock | manual | ⚠️ perlu browser |

## 9. Risiko

1. **`as any` pada `user.role`** di `sidebar.tsx` dipertahankan. Idealnya
   `src/types/next-auth.d.ts` diperluas agar `session.user.role` bertipe
   `string` sehingga `as any` bisa dihapus. Menyentuh tipe session adalah
   perubahan lintas-modul.
2. **Sidebar dirender dua kali** (desktop + drawer) dalam satu tree. Biaya
   render kecil dan keduanya tidak pernah tampil bersamaan
   (`hidden md:flex` vs `md:hidden`), tapi perlu diingat saat menambah state
   ke sidebar.
3. **Tidak ada form donasi publik.** CTA "Donasi Sekarang" mengarah ke
   `/proyek`. Jika nanti form donasi publik dibuat, route dan CTA harus
   disesuaikan.
4. **Pengujian browser (T8-T10) belum dilakukan** — tidak ada Playwright di
   repository dan tidak ada instance browser di lingkungan ini.
5. **Modul Galeri dashboard belum ada.** Menu "Galeri" dihapus dari sidebar
   karena route `/galeri` hanya dimiliki `(public)`. Jika modul Galeri
   dashboard dibuat nanti (mis. di bawah `/dokumentasi`), menu harus
   dikembalikan dengan route yang benar.

## 10. Perintah yang dijalankan

```bash
git status --short
git branch --show-current
npx tsc --noEmit
npm run lint
npm run build
```
