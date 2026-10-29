import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { proposalCreateInputSchema, proposalListQuerySchema } from '@/lib/validations'

const bolehMenyusun = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR'])

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    }

    const params = Object.fromEntries(new URL(request.url).searchParams)
    const parsed = proposalListQuerySchema.safeParse(params)
    if (!parsed.success) {
      return NextResponse.json({ success: false, data: null, message: parsed.error.issues[0]?.message ?? 'Filter tidak valid', error: 'Validation error' }, { status: 400 })
    }
    const { page, limit, kegiatanId, status, search } = parsed.data
    const where: Prisma.ProposalWhereInput = {
      ...(kegiatanId && { kegiatanId }),
      ...(status && { status }),
      ...(search && { OR: [{ judul: { contains: search, mode: 'insensitive' } }, { kegiatan: { namaKegiatan: { contains: search, mode: 'insensitive' } } }] }),
    }
    const [data, total] = await Promise.all([
      prisma.proposal.findMany({
        where,
        select: {
          id: true, kegiatanId: true, versi: true, revisiDariId: true, judul: true,
          status: true, submittedAt: true, reviewedAt: true, createdAt: true, updatedAt: true,
          kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ kegiatanId: 'asc' }, { versi: 'desc' }],
      }),
      prisma.proposal.count({ where }),
    ])
    return NextResponse.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, message: 'Daftar proposal berhasil dimuat', error: null })
  } catch (error) {
    console.error('[proposal:list] gagal:', error)
    return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    }
    if (!bolehMenyusun.has(session.user.role ?? '')) {
      return NextResponse.json({ success: false, data: null, message: 'Anda tidak berhak menyusun proposal', error: 'Insufficient permissions' }, { status: 403 })
    }
    const body = await request.json().catch(() => null)
    const parsed = proposalCreateInputSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ success: false, data: null, message: parsed.error.issues[0]?.message ?? 'Data proposal tidak valid', error: 'Validation error' }, { status: 400 })
    }
    const { kegiatanId, judul, isi, rabId } = parsed.data
    const kegiatan = await prisma.kegiatan.findUnique({ where: { id: kegiatanId }, select: { id: true } })
    if (!kegiatan) {
      return NextResponse.json({ success: false, data: null, message: 'Kegiatan tidak ditemukan', error: 'Not found' }, { status: 404 })
    }
    let snapshot: Prisma.InputJsonValue | typeof Prisma.JsonNull = Prisma.JsonNull
    if (rabId) {
      const rab = await prisma.rab.findFirst({
        where: { id: rabId, kegiatanId },
        select: { id: true, kodeRab: true, judul: true, total: true, rabItems: { select: { namaItem: true, kategori: true, volume: true, satuan: true, hargaSatuan: true, jumlah: true, keterangan: true }, orderBy: { createdAt: 'asc' } } },
      })
      if (!rab) {
        return NextResponse.json({ success: false, data: null, message: 'RAB tidak ditemukan pada kegiatan yang dipilih', error: 'Validation error' }, { status: 400 })
      }
      snapshot = {
        id: rab.id, kodeRab: rab.kodeRab, judul: rab.judul, total: Number(rab.total),
        items: rab.rabItems.map((item) => ({ ...item, volume: Number(item.volume), hargaSatuan: Number(item.hargaSatuan), jumlah: Number(item.jumlah) })),
      }
    }
    const proposal = await prisma.proposal.create({
      data: { kegiatanId, judul, isi, rabId: rabId ?? null, rabSnapshot: snapshot, versi: 1, status: 'DRAFT' },
      select: { id: true, kegiatanId: true, versi: true, judul: true, isi: true, rabId: true, rabSnapshot: true, status: true, createdAt: true },
    })
    return NextResponse.json({ success: true, data: proposal, message: 'Draft proposal berhasil dibuat', error: null }, { status: 201 })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ success: false, data: null, message: 'Kegiatan ini sudah memiliki proposal. Buat revisi dari versi terakhir.', error: 'Proposal already exists' }, { status: 409 })
    }
    console.error('[proposal:create] gagal:', error)
    return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}
