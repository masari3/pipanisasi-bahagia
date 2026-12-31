import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
})

export const kegiatanSchema = z.object({
  judul: z.string().min(1, 'Judul harus diisi'),
  deskripsi: z.string().min(1, 'Deskripsi harus diisi'),
  tanggalMulai: z.string().min(1, 'Tanggal mulai harus diisi'),
  tanggalSelesai: z.string().min(1, 'Tanggal selesai harus diisi'),
  lokasi: z.string().min(1, 'Lokasi harus diisi'),
  jenisKegiatan: z.string().min(1, 'Jenis kegiatan harus diisi'),
  targetDana: z.number().min(0, 'Target dana harus positif'),
  status: z.string().optional(),
})

export const proposalSchema = z.object({
  judul: z.string().min(1, 'Judul harus diisi'),
  deskripsi: z.string().min(1, 'Deskripsi harus diisi'),
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
  jumlahDana: z.number().min(0, 'Jumlah dana harus positif'),
  status: z.string().optional(),
})

const proposalStatuses = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'] as const

export const proposalCreateInputSchema = z.object({
  kegiatanId: z.string().uuid('Kegiatan tidak valid'),
  judul: z.string().trim().min(3, 'Judul minimal 3 karakter').max(200, 'Judul maksimal 200 karakter'),
  isi: z.string().trim().min(20, 'Isi proposal minimal 20 karakter').max(50000, 'Isi proposal maksimal 50.000 karakter'),
  rabId: z.string().uuid('RAB tidak valid').nullable().optional(),
})

export const proposalPatchInputSchema = z.object({
  judul: z.string().trim().min(3, 'Judul minimal 3 karakter').max(200, 'Judul maksimal 200 karakter').optional(),
  isi: z.string().trim().min(20, 'Isi proposal minimal 20 karakter').max(50000, 'Isi proposal maksimal 50.000 karakter').optional(),
  rabId: z.string().uuid('RAB tidak valid').nullable().optional(),
  status: z.enum(proposalStatuses).optional(),
  reviewNote: z.string().trim().max(5000, 'Catatan maksimal 5.000 karakter').optional(),
}).refine((data) => Object.keys(data).length > 0, 'Tidak ada perubahan yang dikirim')

export const proposalListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(10),
  kegiatanId: z.string().uuid().optional().catch(undefined),
  status: z.enum(proposalStatuses).optional().catch(undefined),
  search: z.string().trim().max(200).catch(''),
})

export const rabItemSchema = z.object({
  nama: z.string().min(1, 'Nama item harus diisi'),
  kategori: z.string().min(1, 'Kategori harus diisi'),
  satuan: z.string().min(1, 'Satuan harus diisi'),
  hargaSatuan: z.number().min(0, 'Harga satuan harus positif'),
  jumlah: z.number().min(1, 'Jumlah minimal 1'),
  subtotal: z.number().min(0, 'Subtotal harus positif'),
})

export const rabSchema = z.object({
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
  items: z.array(rabItemSchema).min(1, 'Minimal 1 item RAB'),
})

export const donasiSchema = z.object({
  nama: z.string().min(1, 'Nama harus diisi'),
  email: z.string().email('Email tidak valid').optional().or(z.literal('')),
  telepon: z.string().min(1, 'Telepon harus diisi'),
  jumlah: z.number().min(1, 'Jumlah donasi minimal Rp 1'),
  metodePembayaran: z.string().min(1, 'Metode pembayaran harus dipilih'),
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
  catatan: z.string().optional(),
})

export const pengeluaranSchema = z.object({
  judul: z.string().min(1, 'Judul harus diisi'),
  deskripsi: z.string().min(1, 'Deskripsi harus diisi'),
  jumlah: z.number().min(1, 'Jumlah harus positif'),
  kategori: z.string().min(1, 'Kategori harus diisi'),
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
  bukti: z.string().optional(),
  status: z.string().optional(),
})

export const agendaSchema = z.object({
  judul: z.string().min(1, 'Judul harus diisi'),
  deskripsi: z.string().min(1, 'Deskripsi harus diisi'),
  tanggal: z.string().min(1, 'Tanggal harus diisi'),
  waktuMulai: z.string().min(1, 'Waktu mulai harus diisi'),
  waktuSelesai: z.string().min(1, 'Waktu selesai harus diisi'),
  lokasi: z.string().min(1, 'Lokasi harus diisi'),
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
})

export const dokumentasiSchema = z.object({
  judul: z.string().min(1, 'Judul harus diisi'),
  deskripsi: z.string().optional(),
  kategori: z.string().min(1, 'Kategori harus diisi'),
  fileUrl: z.string().url('URL tidak valid').min(1, 'File harus diunggah'),
  kegiatanId: z.string().min(1, 'Kegiatan harus dipilih'),
})

export const userSchema = z.object({
  name: z.string().min(1, 'Nama harus diisi'),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter').optional(),
  role: z.string().min(1, 'Role harus dipilih'),
  status: z.string().optional(),
})

// ---------------------------------------------------------------------------
// Auth: registrasi, profil, dan reset password
// ---------------------------------------------------------------------------

export const PASSWORD_MIN_LENGTH = 8

/** Registrasi publik. Role tidak diterima dari client — selalu DONATUR. */
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  email: z.string().trim().toLowerCase().email('Email tidak valid'),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Password minimal ${PASSWORD_MIN_LENGTH} karakter`),
  phone: z.string().trim().optional(),
})

/**
 * Perbaruan profil. Sengaja TIDAK memuat email, password, role, atau isActive:
 * field sensitif tidak boleh diubah lewat jalur ini.
 */
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
  phone: z.string().trim().max(30, 'Telepon terlalu panjang').optional(),
})

/** Ganti password: mewajibkan password saat ini sebagai verifikasi. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Password saat ini wajib diisi'),
    newPassword: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Password minimal ${PASSWORD_MIN_LENGTH} karakter`),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Password baru harus berbeda dari password saat ini',
    path: ['newPassword'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email tidak valid'),
})

/**
 * Reset password. Token mentah datang dari link; panjang minimal dipakai agar
 * nilai kosong/garbage langsung ditolak sebelum query.
 */
export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(32, 'Token tidak valid'),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Password minimal ${PASSWORD_MIN_LENGTH} karakter`),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak sama',
    path: ['confirmPassword'],
  })

// ---------------------------------------------------------------------------
// Data Kegiatan (CRUD, filter, arsip) — lihat docs/blueprints/data-kegiatan.md
// ---------------------------------------------------------------------------

/** Nilai harus sama dengan enum Prisma. */
export const JENIS_KEGIATAN_VALUES = [
  'PIPANISASI',
  'SUMUR',
  'AIR_BERSIH',
  'SOSIAL',
] as const

export const STATUS_KEGIATAN_VALUES = [
  'DRAFT',
  'PROPOSAL',
  'PENGGALANGAN_DANA',
  'PELAKSANAAN',
  'SELESAI',
  'LAPORAN',
  'ARSIP',
] as const

/** Kolom yang boleh diurutkan pada daftar kegiatan (whitelist anti-injection). */
export const KEGIATAN_SORT_FIELDS = [
  'createdAt',
  'namaKegiatan',
  'tanggalMulai',
  'targetDana',
] as const

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Tanggal `YYYY-MM-DD` yang valid secara kalender; '' / null dianggap kosong. */
const tanggalOpsi = z
  .string()
  .trim()
  .refine(
    (v) => {
      if (v === '') return true
      if (!DATE_ONLY_RE.test(v)) return false
      const [y, m, d] = v.split('-').map(Number)
      const probe = new Date(Date.UTC(y, m - 1, d))
      return (
        probe.getUTCFullYear() === y &&
        probe.getUTCMonth() === m - 1 &&
        probe.getUTCDate() === d
      )
    },
    { error: 'Format tanggal harus YYYY-MM-DD dan merupakan tanggal valid' }
  )

/** Angka finit ≥ `min` (string numerik diterima, '' / null → null). */
function angkaOpsi(label: string, min = 0, max?: number) {
  let numberSchema = z
    .number({ error: `${label} harus berupa angka` })
    .min(min, `${label} harus minimal ${min}`)
  if (max !== undefined) {
    numberSchema = numberSchema.max(max, `${label} harus maksimal ${max}`)
  }
  return z
    .preprocess(
      (v) => {
        if (v === '' || v === null || v === undefined) return null
        if (typeof v === 'string') return Number(v)
        return v
      },
      numberSchema.nullable()
    )
    .optional()
}

/** Bila keduanya terisi, tanggal selesai tidak boleh lebih awal dari mulai. */
function cekUrutanTanggal(data: {
  tanggalMulai?: string | null
  tanggalSelesai?: string | null
}): boolean {
  const mulai = data.tanggalMulai || null
  const selesai = data.tanggalSelesai || null
  if (!mulai || !selesai) return true
  return selesai >= mulai
}

const pesanUrutanTanggal = {
  message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
  path: ['tanggalSelesai'] as string[],
}

/** Enum opsional pada query: nilai kosong (tanpa filter) diizinkan; invalid → fallback. */
function enumOpsi<const T extends readonly string[]>(values: T) {
  return z.union([z.enum(values), z.literal('')]).catch('')
}

/** Field pembuatan kegiatan. Tanpa refine agar bisa di-`partial()` untuk PATCH. */
const kegiatanFieldSchema = z.object({
  namaKegiatan: z
    .string()
    .trim()
    .min(1, 'Nama kegiatan harus diisi')
    .max(200, 'Nama kegiatan terlalu panjang'),
  jenisKegiatan: z.enum(JENIS_KEGIATAN_VALUES, {
    error: 'Jenis kegiatan tidak valid',
  }),
  deskripsi: z.string().max(5000, 'Deskripsi terlalu panjang').optional(),
  latarBelakang: z.string().max(5000, 'Latar belakang terlalu panjang').optional(),
  tujuan: z.string().max(5000, 'Tujuan terlalu panjang').optional(),
  lokasi: z.string().max(300, 'Lokasi terlalu panjang').optional(),
  alamat: z.string().max(500, 'Alamat terlalu panjang').optional(),
  desa: z.string().max(100, 'Desa terlalu panjang').optional(),
  kecamatan: z.string().max(100, 'Kecamatan terlalu panjang').optional(),
  kabupaten: z.string().max(100, 'Kabupaten terlalu panjang').optional(),
  provinsi: z.string().max(100, 'Provinsi terlalu panjang').optional(),
  latitude: angkaOpsi('Latitude', -90, 90),
  longitude: angkaOpsi('Longitude', -180, 180),
  tanggalMulai: tanggalOpsi.nullable().optional(),
  tanggalSelesai: tanggalOpsi.nullable().optional(),
  targetDana: angkaOpsi('Target dana'),
  jumlahPenerimaManfaat: angkaOpsi('Jumlah penerima manfaat'),
  jumlahMasjid: angkaOpsi('Jumlah masjid'),
  jumlahKk: angkaOpsi('Jumlah KK'),
  panjangPipa: angkaOpsi('Panjang pipa'),
  sumberAir: z.string().max(200, 'Sumber air terlalu panjang').optional(),
  status: z.enum(STATUS_KEGIATAN_VALUES, {
    error: 'Status kegiatan tidak valid',
  }).optional(),
})

/** Pembuatan kegiatan. Kolom unik (slug/kode) dijamin database + retry. */
export const kegiatanCreateSchema = kegiatanFieldSchema.refine(
  cekUrutanTanggal,
  pesanUrutanTanggal
)

/**
 * Perubahan kegiatan (PUT). Semua field opsional — field yang tidak dikirim
 * tidak diubah. `slug` dan `kodeKegiatan` sengaja tidak ada: keduanya stabil
 * setelah dibuat agar URL publik /proyek/[slug] tidak mati.
 */
export const kegiatanPatchSchema = kegiatanFieldSchema
  .partial()
  .extend({
    namaKegiatan: kegiatanFieldSchema.shape.namaKegiatan
      .min(1, 'Nama kegiatan harus diisi')
      .optional(),
  })
  .refine(cekUrutanTanggal, pesanUrutanTanggal)

/**
 * Query daftar kegiatan. Nilai tak valid diabaikan dengan fallback aman
 * (bukan 400) agar filter UI tidak pernah merusak halaman.
 */
export const kegiatanListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(10),
  search: z.string().trim().max(200).catch(''),
  status: enumOpsi(STATUS_KEGIATAN_VALUES),
  jenisKegiatan: enumOpsi(JENIS_KEGIATAN_VALUES),
  lokasi: z.string().trim().max(200).catch(''),
  dariTanggal: tanggalOpsi.catch(''),
  sampaiTanggal: tanggalOpsi.catch(''),
  sortBy: z.enum(KEGIATAN_SORT_FIELDS).catch('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).catch('desc'),
})


const rabStatuses = ['DRAFT', 'APPROVED', 'REVISION'] as const
const rabKategori = ['MATERIAL', 'TRANSPORTASI', 'KONSUMSI', 'TENAGA', 'PERALATAN', 'LAINNYA'] as const

export const rabItemInputSchema = z.object({
  namaItem: z.string().trim().min(1, 'Nama item harus diisi').max(200),
  kategori: z.enum(rabKategori, { error: 'Kategori item tidak valid' }),
  volume: z.coerce.number().positive('Volume harus lebih dari 0').max(1000000),
  satuan: z.string().trim().min(1, 'Satuan harus diisi').max(30),
  hargaSatuan: z.coerce.number().min(0, 'Harga satuan tidak boleh negatif').max(100000000000),
  keterangan: z.string().trim().max(500).nullable().optional(),
})

export const rabCreateInputSchema = z.object({
  kegiatanId: z.string().uuid('Kegiatan tidak valid'),
  judul: z.string().trim().min(3, 'Judul minimal 3 karakter').max(200),
  items: z.array(rabItemInputSchema).min(1, 'Minimal 1 item RAB').max(200),
})

export const rabPatchInputSchema = z.object({
  judul: z.string().trim().min(3, 'Judul minimal 3 karakter').max(200).optional(),
  items: z.array(rabItemInputSchema).min(1, 'Minimal 1 item RAB').max(200).optional(),
  status: z.enum(rabStatuses).optional(),
  catatanRevisi: z.string().trim().max(5000).optional(),
}).refine((d) => Object.keys(d).length > 0, 'Tidak ada perubahan yang dikirim')

export const rabListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(10),
  kegiatanId: z.string().uuid().optional().catch(undefined),
  status: z.enum(rabStatuses).optional().catch(undefined),
  search: z.string().trim().max(200).catch(''),
})

export const donaturInputSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
  email: z.string().trim().toLowerCase().email('Email tidak valid').max(200).nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(20).nullable().optional().or(z.literal('')),
  alamat: z.string().trim().max(500).nullable().optional().or(z.literal('')),
})
export const donaturPatchSchema = donaturInputSchema.partial().refine(
  (d) => Object.keys(d).length > 0, 'Tidak ada perubahan yang dikirim'
)
export const donaturListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(10),
  search: z.string().trim().max(200).catch(''),
})
