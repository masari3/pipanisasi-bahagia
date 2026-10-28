import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import prisma from './prisma'
import { rateLimit } from './rate-limit'

/** Percobaan login maksimal per email dalam jendela waktu (anti brute-force). */
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_WINDOW_MS = 15 * 60 * 1000

export const {
  handlers,
  signIn,
  signOut,
  auth,
} = NextAuth({
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const email = credentials.email as string
        const password = credentials.password as string

        // Anti brute-force: batasi percobaan per email. authorize() tidak
        // mempunyai akses ke request/IP di NextAuth v5, sehingga kuncinya
        // email. Dilampaui → diperlakukan sama seperti password salah
        // (pesan generik, tanpa membocorkan keberadaan akun).
        if (!rateLimit(`login:${email.toLowerCase()}`, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS)) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: { userRoles: { include: { role: true } } },
        })

        // Balasan sengaja identik untuk "user tidak ada", "password salah", dan
        // "akun nonaktif" agar respons tidak membocorkan keberadaan akun.
        if (!user || !user.password) {
          return null
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)

        if (!isPasswordValid) {
          return null
        }

        if (!user.isActive) {
          return null
        }

        // Verifikasi email hanya menahan login bila fiturnya diaktifkan.
        // Default nonaktif sehingga perilaku aplikasi tidak berubah.
        // Lihat docs/blueprints/auth-login-profil-reset.md bagian 3.4.
        if (
          process.env.EMAIL_VERIFICATION_ENABLED === 'true' &&
          !user.emailVerified
        ) {
          throw new Error('EMAIL_NOT_VERIFIED')
        }

        // Nilai role diteruskan ke callback jwt() lewat objek user.
        const role = user.userRoles[0]?.role?.name

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id
        // `role` sudah bertipe di src/types/next-auth.d.ts, tidak perlu any.
        token.role = user.role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string
        session.user.role = token.role as string
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/login',
  },
  session: {
    strategy: 'jwt',
  },
})
