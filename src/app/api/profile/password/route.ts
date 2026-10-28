import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { changePasswordSchema } from '@/lib/validations'
import { rateLimit } from '@/lib/rate-limit'
import { revokeTokens } from '@/lib/reset-token'

const PASSWORD_HASH_ROUNDS = 12

/**
 * Ganti password akun milik session yang sedang login.
 *
 * Mewajibkan password saat ini sebagai verifikasi, sehingga sesi yang
 * dicuri tidak cukup untuk mengambil alih akun tanpa mengetahui password.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!rateLimit(`chgpass:${session.user.id}:${ip}`, 10, 15 * 60 * 1000)) {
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

    const body = await request.json().catch(() => null)
    const parsed = changePasswordSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: parsed.error.issues[0]?.message ?? 'Data tidak valid',
          error: 'Validation error',
        },
        { status: 400 }
      )
    }

    const { currentPassword, newPassword } = parsed.data

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, password: true },
    })

    // Pesan generik: jangan bocorkan apakah akun punya password sama sekali.
    if (!user || !user.password) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Password saat ini tidak sesuai.',
          error: 'Invalid credentials',
        },
        { status: 400 }
      )
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, user.password)
    if (!isCurrentValid) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Password saat ini tidak sesuai.',
          error: 'Invalid credentials',
        },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(newPassword, PASSWORD_HASH_ROUNDS)

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
      select: { id: true },
    })

    // Password sudah diganti lewat jalur terverifikasi — cabut token reset
    // yang mungkin masih beredar agar tidak bisa dipakai setelahnya.
    if (user.email) {
      await revokeTokens(user.email)
    }

    return NextResponse.json(
      {
        success: true,
        data: null,
        message: 'Password berhasil diubah.',
        error: null,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[profile/password] gagal:', error)
    return NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Terjadi kesalahan pada server.',
        error: 'Internal server error',
      },
      { status: 500 }
    )
  }
}
