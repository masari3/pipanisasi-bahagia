import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { donaturPatchSchema } from '@/lib/validations'
import { cariDuplikat, DONATUR_BOLEH_BACA, DONATUR_BOLEH_HAPUS, DONATUR_BOLEH_TULIS, normalisasiEmail, normalisasiPhone, ringkasanDonatur } from '@/lib/donatur'

const err = (message: string, error: string, status: number) =>
  NextResponse.json({ success: false, data: null, message, error }, { status })

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!DONATUR_BOLEH_BACA.has(session.user.role ?? '')) return err('Anda tidak berhak melihat data donatur', 'Insufficient permissions', 403)
    const { id } = await params
    const donatur = await prisma.donatur.findUnique({
      where: { id },
      include: {
        _count: { select: { donasis: true } },
        donasis: {
          orderBy: { tanggal: 'desc' }, take: 100,
          select: { id: true, tanggal: true, nominal: true, metode: true, bank: true, status: true, kegiatan: { select: { id: true, namaKegiatan: true, slug: true } } },
        },
      },
    })
    if (!donatur) return err('Donatur tidak ditemukan', 'Not found', 404)
    const ringkasan = await ringkasanDonatur([id])
    return NextResponse.json({
      success: true,
      data: { ...donatur, totalVerified: ringkasan.get(id)?.totalVerified ?? 0, donasiTerakhir: ringkasan.get(id)?.donasiTerakhir ?? null },
      message: 'Detail donatur berhasil dimuat', error: null,
    })
  } catch (error) {
    console.error('[donatur:detail] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!DONATUR_BOLEH_TULIS.has(session.user.role ?? '')) return err('Anda tidak berhak mengubah donatur', 'Insufficient permissions', 403)
    const { id } = await params
    const existing = await prisma.donatur.findUnique({ where: { id } })
    if (!existing) return err('Donatur tidak ditemukan', 'Not found', 404)
    const parsed = donaturPatchSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return err(parsed.error.issues[0]?.message ?? 'Data donatur tidak valid', 'Validation error', 400)
    const email = normalisasiEmail(parsed.data.email)
    const phone = normalisasiPhone(parsed.data.phone)
    if (parsed.data.phone?.trim() && !phone) return err('Nomor telepon tidak valid', 'Validation error', 400)
    const duplikat = await cariDuplikat(email, phone, id)
    if (duplikat) return err(`Kontak sudah dipakai donatur "${duplikat.nama}"`, 'Conflict', 409)
    const donatur = await prisma.donatur.update({
      where: { id },
      data: {
        ...(parsed.data.nama !== undefined && { nama: parsed.data.nama }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(parsed.data.alamat !== undefined && { alamat: parsed.data.alamat?.trim() || null }),
      },
    })
    return NextResponse.json({ success: true, data: donatur, message: 'Donatur berhasil diperbarui', error: null })
  } catch (error) {
    console.error('[donatur:update] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!DONATUR_BOLEH_HAPUS.has(session.user.role ?? '')) return err('Anda tidak berhak menghapus donatur', 'Insufficient permissions', 403)
    const { id } = await params
    const existing = await prisma.donatur.findUnique({ where: { id }, include: { _count: { select: { donasis: true } } } })
    if (!existing) return err('Donatur tidak ditemukan', 'Not found', 404)
    if (existing._count.donasis > 0) return err('Donatur sudah memiliki riwayat donasi dan tidak dapat dihapus', 'Conflict', 409)
    await prisma.donatur.delete({ where: { id } })
    return NextResponse.json({ success: true, data: null, message: 'Donatur berhasil dihapus', error: null })
  } catch (error) {
    console.error('[donatur:delete] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}
