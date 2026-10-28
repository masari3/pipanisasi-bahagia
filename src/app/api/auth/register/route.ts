import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { registerSchema } from '@/lib/validations'
import { rateLimit } from '@/lib/rate-limit'
import { issueToken } from '@/lib/reset-token'
import { sendEmail } from '@/lib/email'

const PASSWORD_HASH_ROUNDS = 12

/**
 * Registrasi publik.
 *
 * Aturan keamanan yang diterapkan:
 * - Seluruh input divalidasi zod di server (bukan hanya di client).
 * - Balasan untuk email terdaftar dan email baru dibuat seragam agar tidak
 *   membocorkan keberadaan akun (anti account-enumeration).
 * - Role selalu DONATUR. Tidak ada jalur registrasi admin dari endpoint ini.
 * - Kegagalan internal tidak pernah mengirim detail error ke client.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

    // Batas permintaan per IP agar endpoint publik tidak disalahgunakan.
    if (!rateLimit(`register:${ip}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Terlalu banyak permintaan. Coba lagi nanti.',
          error: 'Too many requests',
        },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    const parsed = registerSchema.safeParse(body)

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

    const { name, email, password, phone } = parsed.data

    const existingUser = await prisma.user.findUnique({ where: { email } })

    // Respons generik — sengaja tidak membedakan "sudah terdaftar" atau tidak.
    const genericResponse = NextResponse.json(
      {
        success: true,
        data: null,
        message:
          'Pendaftaran diterima. Silakan cek email Anda untuk langkah berikutnya.',
        error: null,
      },
      { status: 202 }
    )

    if (existingUser) {
      return genericResponse
    }

    const hashedPassword = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS)
    const verificationEnabled = process.env.EMAIL_VERIFICATION_ENABLED === 'true'

    await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone: phone || null,
        // Bila verifikasi diaktifkan, akun masih kosong sampai tervalidasi.
        emailVerified: verificationEnabled ? null : new Date(),
        userRoles: {
          create: {
            role: {
              connectOrCreate: {
                where: { name: 'DONATUR' },
                create: { name: 'DONATUR', description: 'Default donor role' },
              },
            },
          },
        },
      },
      select: { id: true },
    })

    if (verificationEnabled) {
      const { raw, expires } = await issueToken(email)
      const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
      const verifyUrl = `${baseUrl}/auth/verify-email?token=${raw}`

      await sendEmail({
        to: email,
        subject: 'Verifikasi email Pipanisasi Bahagia',
        text: [
          'Terima kasih telah mendaftar.',
          '',
          'Silakan verifikasi email Anda dengan membuka tautan berikut:',
          verifyUrl,
          '',
          `Tautan berlaku sampai ${expires.toISOString()}.`,
          '',
          'Jika Anda tidak merasa mendaftar, abaikan email ini.',
        ].join('\n'),
      })
    }

    return genericResponse
  } catch (error) {
    // Detail error hanya untuk log server, tidak untuk client.
    console.error('[auth/register] gagal:', error)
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
