import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'

/**
 * Proteksi route halaman (Next.js 16: `middleware.ts` sudah diganti nama
 * menjadi `proxy.ts` — lihat node_modules/next/dist/docs/.../proxy.md).
 *
 * Ini pemeriksaan optimistik: hanya membaca JWT dari cookie, tanpa query
 * database, karena proxy berjalan di setiap request termasuk prefetch.
 * Otorisasi tetap dijalankan di server pada setiap Route Handler lewat
 * `await auth()`, jadi menyembunyikan menu bukan satu-satunya pengaman.
 */

// Rute yang boleh diakses tanpa login.
const PUBLIC_PATHS = ['/', '/proyek', '/galeri', '/tentang', '/transparansi', '/berdonasi', '/kontak', '/auth']

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  )
}

// Route handler API mengatur autentikasinya sendiri; proxy tidak menyentuhnya
// agar tidak dobel dan tetap menjaga pesan error 401/403 yang spesifik.
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)'],
}

export default auth((req) => {
  const { pathname } = req.nextUrl
  const isLoggedIn = !!req.auth?.user

  // Halaman auth hanya untuk tamu. User yang sudah login diarahkan ke dashboard.
  if (pathname.startsWith('/auth')) {
    if (isLoggedIn) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    return NextResponse.next()
  }

  // Rute publik bebas diakses.
  if (isPublicPath(pathname)) {
    return NextResponse.next()
  }

  // Selain itu dianggap terproteksi.
  if (!isLoggedIn) {
    const loginUrl = new URL('/auth/login', req.url)
    // callbackUrl dipakai halaman login untuk kembali ke tujuan semula.
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
})
