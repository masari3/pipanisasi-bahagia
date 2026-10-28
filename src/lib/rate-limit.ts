/**
 * Rate limiter in-memory (sliding window).
 *
 * Sengaja tanpa dependency tambahan. Cukup untuk memperlambat brute-force di
 * satu proses, BUKAN pengganti rate limiter terdistribusi (Redis) untuk
 * produksi multi-instance. Lihat docs/blueprints/auth-login-profil-reset.md.
 */

interface Bucket {
  /** Timestamp (ms) dari setiap percobaan yang masih dalam jendela. */
  hits: number[];
}

const store = new Map<string, Bucket>();

/**
 * Matikan rate limit HANYA untuk test otomatis.
 *
 * Test berjalan terhadap server development lewat HTTP, sehingga seluruh request
 * terlihat berasal dari IP yang sama dan dengan cepat memenuhi batas harian.
 * Nilai ini dibaca dari environment pada saat runtime sehingga tidak mungkin
 * aktif di production: `NEXT_PHASE` di-set oleh Next.js hanya saat build, dan
 * `NODE_ENV` di production selalu `production`.
 */
function isRateLimitDisabled(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.TEST_RATE_LIMIT_OFF === 'true';
}

/**
 * Catat satu percobaan dan putuskan apakah masih diizinkan.
 *
 * @returns `true` bila percobaan ini diizinkan, `false` bila melebihi batas.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  if (isRateLimitDisabled()) return true;

  const now = Date.now();
  const bucket = store.get(key);

  const hits = (bucket?.hits ?? []).filter((t) => now - t < windowMs);

  if (hits.length >= limit) {
    store.set(key, { hits });
    return false;
  }

  hits.push(now);
  store.set(key, { hits });
  return true;
}

/** Sisa waktu (ms) sampai percobaan berikutnya diizinkan, 0 bila sudah lewat. */
export function retryAfterMs(key: string, windowMs: number): number {
  const bucket = store.get(key);
  if (!bucket || bucket.hits.length === 0) return 0;

  const now = Date.now();
  const oldest = Math.min(...bucket.hits);
  const remaining = windowMs - (now - oldest);
  return remaining > 0 ? remaining : 0;
}

/**
 * Hapus bucket yang sudah kedaluwarsa. Dipanggil berkala agar Map tidak tumbuh
 * tanpa batas pada proses jangka panjang.
 */
export function cleanupRateLimit(windowMs: number): void {
  const now = Date.now();
  for (const [key, bucket] of store) {
    const alive = bucket.hits.filter((t) => now - t < windowMs);
    if (alive.length === 0) store.delete(key);
    else store.set(key, { hits: alive });
  }
}

/**
 * Kosongkan seluruh bucket. Hanya untuk test — memastikan satu test tidak
 * mewarisi hitungan dari test sebelumnya.
 */
export function resetRateLimit(): void {
  store.clear();
}
