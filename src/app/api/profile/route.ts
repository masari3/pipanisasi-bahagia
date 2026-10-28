import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { updateProfileSchema } from '@/lib/validations'

/**
 * Profil akun milik session yang sedang login.
 *
 * ID diambil dari session, BUKAN dari body/path, sehingga user tidak bisa
 * menyunting profil user lain dengan memanipulasi request.
 * Field sensitif (email, password, role, isActive) sengaja tidak diterima.
 */

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  image: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
} as const

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: userSelect,
    })

    if (!user) {
      return NextResponse.json(
        { success: false, data: null, message: 'User not found', error: 'Not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: user,
      message: 'Profil fetched successfully',
      error: null,
    })
  } catch (error) {
    console.error('[profile] GET gagal:', error)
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

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => null)
    const parsed = updateProfileSchema.safeParse(body)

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

    const { name, phone } = parsed.data

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        phone: phone ?? null,
      },
      select: userSelect,
    })

    return NextResponse.json({
      success: true,
      data: user,
      message: 'Profil berhasil diperbarui',
      error: null,
    })
  } catch (error) {
    console.error('[profile] PATCH gagal:', error)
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
