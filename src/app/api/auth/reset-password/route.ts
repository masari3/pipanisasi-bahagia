import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { resetPasswordSchema } from '@/lib/validations'
import { rateLimit } from '@/lib/rate-limit'
import { consumeToken } from '@/lib/reset-token'

const PASSWORD_HASH_ROUNDS = 12

/**
 * Konfirmasi reset password.
 *
 * Token divalidasi, password baru di-hash, lalu token dihapus (sekali pakai).
 * Pesan error sengaja generik supaya penyerang tidak bisa membedakan token
 * tidak ada / kedaluwarsa / sudah dipakai.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

    if (!rateLimit(`reset:${ip}`, 10, 15 * 60 * 1000)) {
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
    const parsed = resetPasswordSchema.safeParse(body)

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

    const { token, password } = parsed.data

    const identifier = await consumeToken(token)

    const invalidResponse = NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Tautan reset tidak valid atau sudah kedaluwarsa.',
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

    const hashedPassword = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS)

    // Ganti password dan cabut seluruh token reset lain untuk akun ini,
    // dalam satu transaksi agar tidak ada token yang tertinggal.
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          // Password sudah diganti — akun dianggap tervalidasi.
          emailVerified: user.emailVerified ?? new Date(),
        },
        select: { id: true },
      }),
      prisma.verificationToken.deleteMany({ where: { identifier } }),
    ])

    return NextResponse.json(
      {
        success: true,
        data: null,
        message: 'Password berhasil diubah. Silakan masuk dengan password baru.',
        error: null,
      },
      { status: 200 }
    )
  } catch (error) {
    // Detail hanya untuk log server.
    console.error('[auth/reset-password] gagal:', error)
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
