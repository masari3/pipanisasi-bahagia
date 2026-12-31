import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { donaturInputSchema, donaturListQuerySchema } from '@/lib/validations'
import { cariDuplikat, DONATUR_BOLEH_BACA, DONATUR_BOLEH_TULIS, normalisasiEmail, normalisasiPhone, ringkasanDonatur } from '@/lib/donatur'

const err = (message: string, error: string, status: number) =>
  NextResponse.json({ success: false, data: null, message, error }, { status })

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!DONATUR_BOLEH_BACA.has(session.user.role ?? '')) return err('Anda tidak berhak melihat data donatur', 'Insufficient permissions', 403)
    const parsed = donaturListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!parsed.success) return err('Filter tidak valid', 'Validation error', 400)
    const { page, limit, search } = parsed.data
    const where: Prisma.DonaturWhereInput = search
      ? { OR: [{ nama: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }] }
      : {}
    const [rows, total] = await Promise.all([
      prisma.donatur.findMany({ where, include: { _count: { select: { donasis: true } } }, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.donatur.count({ where }),
    ])
    const ringkasan = await ringkasanDonatur(rows.map((r) => r.id))
    const data = rows.map((r) => ({ ...r, totalVerified: ringkasan.get(r.id)?.totalVerified ?? 0, donasiTerakhir: ringkasan.get(r.id)?.donasiTerakhir ?? null }))
    return NextResponse.json({ success: true, data, message: 'Daftar donatur berhasil dimuat', error: null, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  } catch (error) {
    console.error('[donatur:list] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!DONATUR_BOLEH_TULIS.has(session.user.role ?? '')) return err('Anda tidak berhak menambah donatur', 'Insufficient permissions', 403)
    const parsed = donaturInputSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return err(parsed.error.issues[0]?.message ?? 'Data donatur tidak valid', 'Validation error', 400)
    const email = normalisasiEmail(parsed.data.email)
    const phone = normalisasiPhone(parsed.data.phone)
    if (parsed.data.phone?.trim() && !phone) return err('Nomor telepon tidak valid', 'Validation error', 400)
    const duplikat = await cariDuplikat(email, phone)
    if (duplikat) return err(`Kontak sudah dipakai donatur "${duplikat.nama}"`, 'Conflict', 409)
    const donatur = await prisma.donatur.create({
      data: { nama: parsed.data.nama, email: email ?? null, phone: phone ?? null, alamat: parsed.data.alamat?.trim() || null },
    })
    return NextResponse.json({ success: true, data: donatur, message: 'Donatur berhasil ditambahkan', error: null }, { status: 201 })
  } catch (error) {
    console.error('[donatur:create] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}
