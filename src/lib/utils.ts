import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatDateTime(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function generateCode(prefix: string, length: number = 4): string {
  const timestamp = Date.now().toString().slice(-length)
  const random = Math.floor(Math.random() * Math.pow(10, length))
    .toString()
    .padStart(length, '0')
  return `${prefix}-${timestamp.slice(0, 2)}${random.slice(0, 2)}`
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Batas hari dalam WIB (UTC+7): 00:00 WIB dari tanggal YYYY-MM-DD.
 * Dipakai filter tanggal agar transaksi dini hari WIB tidak salah rentang
 * (konsisten dengan modul dashboard).
 */
export function wibDayStart(dateOnly: string): Date {
  return new Date(`${dateOnly}T00:00:00+07:00`)
}

/** Tanggal YYYY-MM-DD pada hari berikutnya (aritmetika bagian tanggal). */
export function nextDateOnly(dateOnly: string): string {
  const [y, m, d] = dateOnly.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

export function calculateBalance(danaMasuk: number, danaKeluar: number): number {
  return Math.round((danaMasuk - danaKeluar) * 100) / 100
}
