import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import type { Prisma, StatusLaporan, TipeLaporan } from '@prisma/client'
import { auth } from '@/lib/auth'
import { ITEMS_PER_PAGE } from '@/lib/constants'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || String(ITEMS_PER_PAGE))
    const kegiatanId = searchParams.get('kegiatanId') || ''
    const tipeLaporan = searchParams.get('tipeLaporan') || ''
    const status = searchParams.get('status') || ''
    const skip = (page - 1) * limit

    const where: Prisma.LaporanWhereInput = {}
    if (kegiatanId) where.kegiatanId = kegiatanId
    if (tipeLaporan) where.tipeLaporan = tipeLaporan as TipeLaporan
    if (status) where.status = status as StatusLaporan

    const [data, total] = await Promise.all([
      prisma.laporan.findMany({
        where,
        include: {
          kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true } },
          creator: { select: { id: true, name: true, email: true } },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.laporan.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data,
      message: 'Laporan fetched successfully',
      error: null,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, data: null, message: 'Internal server error', error: String(error) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const userId = session.user.id
    if (!userId) {
      return NextResponse.json(
        { success: false, data: null, message: 'User ID not found in session', error: 'Session error' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { kegiatanId, judul, isi, tipeLaporan, fileUrl } = body

    if (!kegiatanId || !judul || !tipeLaporan) {
      return NextResponse.json(
        { success: false, data: null, message: 'kegiatanId, judul, and tipeLaporan are required', error: 'Validation error' },
        { status: 400 }
      )
    }

    const kegiatan = await prisma.kegiatan.findUnique({ where: { id: kegiatanId } })
    if (!kegiatan) {
      return NextResponse.json(
        { success: false, data: null, message: 'Kegiatan not found', error: 'Not found' },
        { status: 404 }
      )
    }

    const laporan = await prisma.laporan.create({
      data: {
        kegiatanId,
        judul,
        isi,
        tipeLaporan,
        fileUrl,
        createdBy: userId,
        status: 'DRAFT',
      },
    })

    return NextResponse.json(
      { success: true, data: laporan, message: 'Laporan created successfully', error: null },
      { status: 201 }
    )
  } catch (error) {
    return NextResponse.json(
      { success: false, data: null, message: 'Internal server error', error: String(error) },
      { status: 500 }
    )
  }
}
