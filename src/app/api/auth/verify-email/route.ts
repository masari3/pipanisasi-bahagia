import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'
import { consumeToken } from '@/lib/reset-token'

/**
 * Verifikasi email. Hanya dipakai bila EMAIL_VERIFICATION_ENABLED=true.
 *
 * Saat fitur nonaktif, endpoint tetap menolak dengan pesan jelas sehingga
 * tidak ada jalur tersembunyi yang bisa disalahartikan sebagai aktif.
 */
export async function POST(request: NextRequest) {
  try {
    const enabled = process.env.EMAIL_VERIFICATION_ENABLED === 'true'

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!rateLimit(`verify:${ip}`, 10, 15 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Terlalu banyak percobaan. Coba lagi nanti.',
          error: 'Too many requests',
        },
        { status: 429 }
      )
    }

    if (!enabled) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Verifikasi email tidak diaktifkan.',
          error: 'Feature disabled',
        },
        { status: 404 }
      )
    }

    const body = await request.json().catch(() => null)
    const token = typeof body?.token === 'string' ? body.token.trim() : ''

    const identifier = await consumeToken(token)

    const invalidResponse = NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.',
        error: 'Invalid token',
      },
      { status: 400 }
    )

    if (!identifier) {
      return invalidResponse
    }

    const user = await prisma.user.findUnique({ where: { email: identifier } })
    if (!user) {
      return invalidResponse
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
      select: { id: true },
    })

    return NextResponse.json(
      {
        success: true,
        data: null,
        message: 'Email berhasil diverifikasi. Silakan masuk ke akun Anda.',
        error: null,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[auth/verify-email] gagal:', error)
    return NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
        error: 'Internal server error',
      },
      { status: 500 }
    )
  }
}
