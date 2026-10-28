/**
 * Alur token reset password / verifikasi email.
 *
 * Memakai model `VerificationToken` yang sudah ada di schema — tanpa perubahan
 * migration. Prinsip keamanan yang dipakai:
 *
 * 1. Token mentah 32 byte (crypto.randomBytes) hanya dikirim ke pemilik lewat
 *    email, dan tidak pernah disimpan atau dilog.
 * 2. Yang disimpan di database adalah SHA-256 dari token ("hash at rest"),
 *    sehingga kebocoran database tidak langsung memberi token yang valid.
 * 3. Token bersifat sekali pakai dan kedaluwarsa (TTL).
 */

import { createHash, randomBytes } from 'crypto'
import prisma from './prisma'

/** Tenggat berlaku untuk token reset password. */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000 // 30 menit

export interface IssuedToken {
  /** Token mentah — hanya untuk dikirim ke pemilik, jangan disimpan/dilogs. */
  raw: string;
  expires: Date;
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}

/**
 * Terbitkan token baru untuk sebuah identifier (email). Token lama untuk
 * identifier yang sama dibuang agar hanya satu token aktif per akun.
 */
export async function issueToken(identifier: string): Promise<IssuedToken> {
  const raw = randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + RESET_TOKEN_TTL_MS)

  await prisma.verificationToken.deleteMany({ where: { identifier } })
  await prisma.verificationToken.create({
    data: {
      identifier,
      token: hashToken(raw),
      expires,
    },
  })

  return { raw, expires }
}

/**
 * Validasi token mentah. Mengembalikan identifier (email) bila valid.
 *
 * Sengaja tidak membedakan "tidak ada" vs "kedaluwarsa" agar penyerang tidak
 * bisa memakai respons untuk memetakan token yang pernah diterbitkan.
 */
export async function consumeToken(raw: string): Promise<string | null> {
  if (!raw) return null

  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(raw) },
  })

  if (!record) return null
  if (record.expires.getTime() < Date.now()) {
    await prisma.verificationToken.deleteMany({
      where: { identifier: record.identifier, token: record.token },
    })
    return null
  }

  // Sekali pakai: hapus sebelum mengembalikan identifier.
  await prisma.verificationToken.deleteMany({
    where: { identifier: record.identifier, token: record.token },
  })

  return record.identifier
}

/** Buang seluruh token milik satu identifier (mis. setelah password diganti). */
export async function revokeTokens(identifier: string): Promise<void> {
  await prisma.verificationToken.deleteMany({ where: { identifier } })
}
