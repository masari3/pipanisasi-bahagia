import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { rabCreateInputSchema, rabListQuerySchema } from '@/lib/validations'
import { hitungItems, RAB_BOLEH_BACA, RAB_BOLEH_MENYUSUN } from '@/lib/rab'

const err = (message: string, error: string, status: number) =>
  NextResponse.json({ success: false, data: null, message, error }, { status })

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!RAB_BOLEH_BACA.has(session.user.role ?? '')) return err('Anda tidak berhak melihat RAB', 'Insufficient permissions', 403)
    const parsed = rabListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!parsed.success) return err('Filter tidak valid', 'Validation error', 400)
    const { page, limit, kegiatanId, status, search } = parsed.data
    const where: Prisma.RabWhereInput = {
      ...(kegiatanId && { kegiatanId }),
      ...(status && { status }),
      ...(search && { OR: [{ judul: { contains: search, mode: 'insensitive' } }, { kodeRab: { contains: search, mode: 'insensitive' } }, { kegiatan: { namaKegiatan: { contains: search, mode: 'insensitive' } } }] }),
    }
    const [data, total] = await Promise.all([
      prisma.rab.findMany({
        where,
        include: { rabItems: { orderBy: { createdAt: 'asc' } }, kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true, targetDana: true } } },
        skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
      }),
      prisma.rab.count({ where }),
    ])
    return NextResponse.json({ success: true, data, message: 'Daftar RAB berhasil dimuat', error: null, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  } catch (error) {
    console.error('[rab:list] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!RAB_BOLEH_MENYUSUN.has(session.user.role ?? '')) return err('Anda tidak berhak menyusun RAB', 'Insufficient permissions', 403)
    const parsed = rabCreateInputSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return err(parsed.error.issues[0]?.message ?? 'Data RAB tidak valid', 'Validation error', 400)
    const { kegiatanId, judul, items } = parsed.data
    const kegiatan = await prisma.kegiatan.findUnique({ where: { id: kegiatanId }, select: { id: true, kodeKegiatan: true } })
    if (!kegiatan) return err('Kegiatan tidak ditemukan', 'Not found', 404)
    const { computed, total } = hitungItems(items)
    const rab = await prisma.$transaction(async (tx) => {
      const urutan = (await tx.rab.count({ where: { kegiatanId } })) + 1
      const kodeRab = `RAB-${kegiatan.kodeKegiatan.replace(/[^A-Za-z0-9]/g, '')}-${String(urutan).padStart(2, '0')}`
      return tx.rab.create({
        data: { kegiatanId, kodeRab, judul, total, status: 'DRAFT', rabItems: { create: computed } },
        include: { rabItems: true, kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true, targetDana: true } } },
      })
    })
    return NextResponse.json({ success: true, data: rab, message: 'RAB berhasil dibuat', error: null }, { status: 201 })
  } catch (error) {
    console.error('[rab:create] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}
