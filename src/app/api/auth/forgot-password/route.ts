import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { forgotPasswordSchema } from '@/lib/validations'
import { rateLimit, retryAfterMs } from '@/lib/rate-limit'
import { issueToken } from '@/lib/reset-token'
import { sendEmail } from '@/lib/email'

/**
 * Permintaan lupa password.
 *
 * Respons SELALU generik ("jika email terdaftar...") sehingga endpoint ini tidak
 * bisa dipakai untuk menebak keberadaan akun. Token mentah tidak pernah muncul
 * di respons maupun log aplikasi — hanya dikirim lewat email.
 */
/**
 * Batas permintaan. Dapat diturunkan lewat environment HANYA di luar
 * production, agar test dapat membuktikan pembatasan berfungsi tanpa
 * menghabiski kuota harian yang sebenarnya.
 */
function attemptLimit(envKey: string, fallback: number): number {
  if (process.env.NODE_ENV === 'production') return fallback;

  const raw = process.env[envKey];
  if (!raw) return fallback;

  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

    if (!rateLimit(`forgot:${ip}`, attemptLimit('TEST_FORGOT_RATE_LIMIT', 3), 60 * 60 * 1000)) {
      const waitSec = Math.ceil(retryAfterMs(`forgot:${ip}`, 60 * 60 * 1000) / 1000)
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: `Terlalu banyak permintaan. Coba lagi dalam ${waitSec} detik.`,
          error: 'Too many requests',
        },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    const parsed = forgotPasswordSchema.safeParse(body)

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

    const { email } = parsed.data
    const genericMessage =
      'Jika email terdaftar, tautan reset password sudah dikirim. Silakan periksa kotak masuk Anda.'

    const user = await prisma.user.findUnique({ where: { email } })

    // Email tidak ditemukan: tetap balas sukses agar tidak membocorkan akun.
    if (user) {
      const { raw, expires } = await issueToken(email)
      const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
      const resetUrl = `${baseUrl}/auth/reset-password?token=${raw}`

      await sendEmail({
        to: email,
        subject: 'Reset password Pipanisasi Bahagia',
        text: [
          'Kami menerima permintaan reset password untuk akun Anda.',
          '',
          'Silakan buka tautan berikut untuk membuat password baru:',
          resetUrl,
          '',
          `Tautan berlaku sampai ${expires.toISOString()} dan hanya bisa dipakai satu kali.`,
          '',
          'Jika Anda tidak meminta ini, abaikan pesan ini. Password Anda tidak berubah.',
        ].join('\n'),
      })
    }

    return NextResponse.json(
      { success: true, data: null, message: genericMessage, error: null },
      { status: 200 }
    )
  } catch (error) {
    // Detail hanya untuk log server.
    console.error('[auth/forgot-password] gagal:', error)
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
