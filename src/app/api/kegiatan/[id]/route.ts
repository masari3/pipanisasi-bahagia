import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { kegiatanPatchSchema } from '@/lib/validations'

/** Jumlah entri relasi transaksi yang dikirim halaman detail (sisanya ada di modul masing-masing). */
const DETAIL_TAKE = 10

/** Otorisasi tulis: hanya SUPER_ADMIN/ADMIN. Mengembalikan respons bila ditolak. */
async function cekPenulis(): Promise<NextResponse | null> {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json(
      { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
      { status: 401 }
    )
  }
  const role = (session.user as { role?: string | null }).role
  if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
    return NextResponse.json(
      { success: false, data: null, message: 'Forbidden', error: 'Insufficient permissions' },
      { status: 403 }
    )
  }
  return null
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { id } = await params
    const kegiatan = await prisma.kegiatan.findUnique({
      where: { id },
      select: {
        id: true,
        kodeKegiatan: true,
        namaKegiatan: true,
        slug: true,
        jenisKegiatan: true,
        deskripsi: true,
        latarBelakang: true,
        tujuan: true,
        lokasi: true,
        alamat: true,
        desa: true,
        kecamatan: true,
        kabupaten: true,
        provinsi: true,
        latitude: true,
        longitude: true,
        tanggalMulai: true,
        tanggalSelesai: true,
        status: true,
        targetDana: true,
        danaTerkumpul: true,
        totalPengeluaran: true,
        saldo: true,
        jumlahPenerimaManfaat: true,
        jumlahMasjid: true,
        jumlahKk: true,
        panjangPipa: true,
        sumberAir: true,
        createdAt: true,
        updatedAt: true,
        // Relasi transaksi dibatasi entri terbaru + _count total agar tidak
        // over-fetch; daftar lengkap tersedia di modul masing-masing.
        proposals: {
          select: { id: true, judul: true, status: true, submittedAt: true, createdAt: true },
          orderBy: { createdAt: 'desc' as const },
          take: DETAIL_TAKE,
        },
        rabs: {
          select: {
            id: true,
            kodeRab: true,
            judul: true,
            total: true,
            status: true,
            rabItems: {
              select: {
                id: true,
                namaItem: true,
                kategori: true,
                volume: true,
                satuan: true,
                hargaSatuan: true,
                jumlah: true,
                keterangan: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' as const },
          take: DETAIL_TAKE,
        },
        donasis: {
          select: { id: true, namaDonatur: true, nominal: true, metode: true, status: true, tanggal: true },
          orderBy: { tanggal: 'desc' as const },
          take: DETAIL_TAKE,
        },
        pengeluarans: {
          select: { id: true, deskripsi: true, kategori: true, nominal: true, status: true, tanggal: true },
          orderBy: { tanggal: 'desc' as const },
          take: DETAIL_TAKE,
        },
        agendas: {
          select: { id: true, judul: true, tanggal: true, status: true, deskripsi: true },
          orderBy: { tanggal: 'asc' as const },
          take: DETAIL_TAKE,
        },
        dokumentasis: {
          select: { id: true, judul: true, kategori: true, fileUrl: true, createdAt: true },
          orderBy: { createdAt: 'desc' as const },
          take: DETAIL_TAKE,
        },
        laporans: {
          select: { id: true, judul: true, tipeLaporan: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' as const },
          take: DETAIL_TAKE,
        },
        _count: {
          select: {
            proposals: true,
            rabs: true,
            donasis: true,
            pengeluarans: true,
            agendas: true,
            dokumentasis: true,
            laporans: true,
          },
        },
      },
    })

    if (!kegiatan) {
      return NextResponse.json(
        { success: false, data: null, message: 'Kegiatan not found', error: 'Not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: kegiatan,
      message: 'Kegiatan fetched successfully',
      error: null,
    })
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[kegiatan:detail] gagal:', error)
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ditolak = await cekPenulis()
    if (ditolak) return ditolak

    const { id } = await params
    const existing = await prisma.kegiatan.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { success: false, data: null, message: 'Kegiatan not found', error: 'Not found' },
        { status: 404 }
      )
    }

    const body = await request.json().catch(() => null)
    const parsed = kegiatanPatchSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: parsed.error.issues[0]?.message || 'Data tidak valid',
          error: 'Validation error',
        },
        { status: 400 }
      )
    }

    const data = parsed.data
    const kegiatan = await prisma.kegiatan.update({
      where: { id },
      data: {
        ...(data.namaKegiatan !== undefined && { namaKegiatan: data.namaKegiatan }),
        // slug & kodeKegiatan TIDAK diubah di sini: keduanya stabil agar URL
        // publik /proyek/[slug] tidak mati (lihat blueprint §3.3).
        ...(data.jenisKegiatan !== undefined && { jenisKegiatan: data.jenisKegiatan }),
        ...(data.deskripsi !== undefined && { deskripsi: data.deskripsi }),
        ...(data.latarBelakang !== undefined && { latarBelakang: data.latarBelakang }),
        ...(data.tujuan !== undefined && { tujuan: data.tujuan }),
        ...(data.lokasi !== undefined && { lokasi: data.lokasi }),
        ...(data.alamat !== undefined && { alamat: data.alamat }),
        ...(data.desa !== undefined && { desa: data.desa }),
        ...(data.kecamatan !== undefined && { kecamatan: data.kecamatan }),
        ...(data.kabupaten !== undefined && { kabupaten: data.kabupaten }),
        ...(data.provinsi !== undefined && { provinsi: data.provinsi }),
        ...(data.latitude !== undefined && { latitude: data.latitude }),
        ...(data.longitude !== undefined && { longitude: data.longitude }),
        ...(data.tanggalMulai !== undefined && {
          tanggalMulai: data.tanggalMulai ? new Date(data.tanggalMulai) : null,
        }),
        ...(data.tanggalSelesai !== undefined && {
          tanggalSelesai: data.tanggalSelesai ? new Date(data.tanggalSelesai) : null,
        }),
        ...(data.targetDana !== undefined && { targetDana: data.targetDana }),
        ...(data.jumlahPenerimaManfaat !== undefined && {
          jumlahPenerimaManfaat: data.jumlahPenerimaManfaat,
        }),
        ...(data.jumlahMasjid !== undefined && { jumlahMasjid: data.jumlahMasjid }),
        ...(data.jumlahKk !== undefined && { jumlahKk: data.jumlahKk }),
        ...(data.panjangPipa !== undefined && { panjangPipa: data.panjangPipa }),
        ...(data.sumberAir !== undefined && { sumberAir: data.sumberAir }),
        ...(data.status !== undefined && { status: data.status }),
      },
    })

    return NextResponse.json({
      success: true,
      data: kegiatan,
      message: 'Kegiatan updated successfully',
      error: null,
    })
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[kegiatan:update] gagal:', error)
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

/**
 * Pengarsipan (soft delete). Hard delete sengaja tidak disediakan: seluruh
 * relasi memakai `onDelete: Cascade`, sehingga hard delete akan menghapus
 * transaksi/laporan kegiatan (lihat blueprint §3.4).
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ditolak = await cekPenulis()
    if (ditolak) return ditolak

    const { id } = await params
    const existing = await prisma.kegiatan.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { success: false, data: null, message: 'Kegiatan not found', error: 'Not found' },
        { status: 404 }
      )
    }

    await prisma.kegiatan.update({
      where: { id },
      data: { status: 'ARSIP' },
    })

    return NextResponse.json({
      success: true,
      data: null,
      message: 'Kegiatan archived successfully',
      error: null,
    })
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[kegiatan:arsip] gagal:', error)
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
