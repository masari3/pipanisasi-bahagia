/**
 * Lapisan pengiriman email.
 *
 * Repository ini belum punya SMTP/nodemailer, jadi default-nya memakai
 * "console sink": pesan dicetak ke log server. Struktur API-nya disengaja
 * menyerupai pengiriman nyata supaya penggantian ke SMTP/S3/Email API cukup
 * mengganti implementasi `sendEmail`, tanpa menyentuh pemanggil.
 *
 * AMAN: fungsi ini TIDAK PERNAH menerima password, hash, atau secret.
 * Tautan bersifat sekali-pakai dan kedaluwarsa.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Kirim email. Ganti body fungsi ini dengan integrasi SMTP/Email API bila
 * tersedia (lihat docs/blueprints/auth-login-profil-reset.md bagian risiko).
 */
export async function sendEmail(message: EmailMessage): Promise<void> {
  // Sink sementara: cetak ke log server. Log berisi URL token — hanya untuk
  // pengembangan. Produksi harus mengganti ini dengan pengiriman nyata dan
  // menonaktifkan cetak token.
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      `[email] Console sink aktif di production — email ke ${message.to} tidak terkirim.`
    )
    return;
  }

  console.info(
    [
      '──────────────────────────────────────────────',
      `[email] Kepada : ${message.to}`,
      `[email] Subjek : ${message.subject}`,
      message.text
        .split('\n')
        .map((line) => `[email] ${line}`)
        .join('\n'),
      '──────────────────────────────────────────────',
    ].join('\n')
  );
}
