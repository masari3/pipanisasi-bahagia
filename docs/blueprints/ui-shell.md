# Blueprint: Fondasi UI dan route shell

## Kondisi audit
- Repository menggunakan Next.js 16.3.5 App Router, React 19.2.8, TypeScript 5, Tailwind CSS 4, Prisma Client 5.22, dan NextAuth 5 beta. Source route ada di `src/app`; root layout menyediakan `SessionProvider` dan `react-hot-toast` `Toaster`.
- Layout publik dan auth terpisah. Grup dashboard memakai layout client yang mengarahkan pengguna tanpa sesi ke `/auth/login`; sidebar desktop ada, sedangkan mobile menggunakan bottom nav.
- Route dashboard aktual: `/dashboard`, `/kegiatan` (+ `new`, `[id]`, `[id]/edit`), `/proposal` (+ `[id]`), `/rab` (+ `new`, `[id]`), `/donasi` (+ `new`), `/pengeluaran` (+ `new`), `/agenda`, `/dokumentasi`, `/donatur`, `/users`, `/laporan` (+ `[id]`), `/arsip`, `/settings`. Route publik: `/`, `/tentang`, `/proyek` (+ `[slug]`), `/galeri`; auth: `/auth/login`.
- Link shell yang terbukti tidak cocok route: sidebar `/user-management`, `/pengaturan`; navbar `/pengaturan/profil`; bottom nav `/menu`. Sidebar route yang tidak tersedia (misalnya `/agenda/new`, `/proposal/new`, `/laporan/buat`) berasal dari halaman modul, bukan shell dan tidak diubah pada pekerjaan ini.
- RBAC tersedia di `src/lib/rbac.ts` dengan role `SUPER_ADMIN`, `ADMIN`, `BENDAHARA`, `OPERATOR`, `DONATUR`; shell lama membandingkan lowercase string secara langsung, sehingga filter khusus role gagal untuk role dari schema. Route protection server-side memerlukan audit terpisah; dashboard saat ini hanya memiliki redirect client berdasarkan sesi.
- Belum ditemukan test script atau test runner pada package.json. `npm run lint` baseline gagal dengan 145 error dan 68 warning, termasuk error di beberapa file shell dan banyak modul di luar scope.

## Tujuan dan pengguna
Memberikan layout dashboard konsisten, aksesibilitas navigasi desktop/mobile, route link shell yang valid, dan menu sensitif difilter sesuai role. Pengguna adalah semua role terautentikasi yang menggunakan dashboard.

## Permission/menu
Menu operasional umum dipertahankan seperti yang ada. Donatur dibatasi ke admin/keuangan pada shell saat ini, ditafsirkan ke role aktual `ADMIN`, `SUPER_ADMIN`, `BENDAHARA`; Users dan Settings dibatasi ke `SUPER_ADMIN`/`ADMIN`. Ini hanya visibilitas UI dan tidak menggantikan authorization server.

## Alur UI
- Desktop: sidebar fixed/collapsible, navbar sticky, konten dengan ruang responsif.
- Mobile: tombol menu pada navbar membuka drawer overlay; tombol close, Escape, klik backdrop, dan navigasi menutup drawer. Bottom nav berisi route valid utama dan tidak lagi memiliki link placeholder.
- Menu aktif mencakup halaman bertingkat dengan pencocokan path segment.
- Tombol aksi shell memiliki label aksesibel, focus-visible, dan aria state.

## Route dan komponen
- Root/public/auth/dashboard routes tidak dipindahkan.
- Komponen: `AdminLayout`, `Sidebar`, `Navbar`, `MobileBottomNav`.
- Tidak ada route handler/server action/model Prisma yang perlu diubah untuk layout shell. Tidak ada schema atau migration.

## Komponen UI bersama
Pola yang tersedia di `src/components/ui`: Button, Input, Select, Textarea, Badge, Dialog, Table, Card, Skeleton; toast memakai `react-hot-toast`. Alert/pagination/empty/loading dibuat berdasarkan komponen yang ada di modul terkait; blueprint ini tidak membuat pola duplikat atau mengubah modul lain.

## Validasi, state, error
Tidak ada mutasi/form shell. States: sesi dashboard memuat, authenticated, unauthenticated redirect; drawer terbuka/tertutup; active nav; toast global. Browser manual dan visual breakpoints harus diverifikasi terpisah.

## Acceptance criteria
1. Semua link pada shell mengarah ke route yang ada.
2. Active state benar untuk halaman root dan child route.
3. Role mendapat menu yang sesuai berdasarkan nama role aktual.
4. Mobile menu dapat dibuka/ditutup lewat tombol, Escape, backdrop, dan pilihan link.
5. Aksi shell dapat dipakai keyboard dan memiliki nama aksesibel.
6. Tidak ada schema, business logic, atau route modul lain yang berubah.

## Risiko
- Sidebar filtering tidak memberi perlindungan server-side; middleware/authz route merupakan pekerjaan tersendiri.
- Beberapa link yang ditemukan di halaman bisnis mengarah ke route belum tersedia, di luar scope shell ini.
- Lint baseline memiliki banyak kegagalan repository-wide yang tidak terkait UI shell.

## Matriks test
| Skenario | Verifikasi |
|---|---|
| Route/menu shell | Audit daftar `src/app/**/page.tsx` terhadap href shell |
| Role menu | Typecheck/lint target; role pakai enum aktual |
| Mobile drawer | Pemeriksaan manual pada lebar 320, 375, 768; buka/tutup, escape, backdrop, link |
| Desktop sidebar | Pemeriksaan manual pada 1024 dan desktop; collapse dan active state |
| Regression | `npm run lint`, `npx tsc --noEmit`, `npx prisma validate`; laporkan baseline |
