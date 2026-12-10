import type { FastifyInstance } from "fastify"
import bcrypt from "bcrypt"
import { OAuth2Client } from "google-auth-library"
import { env } from "../../config/env"
import { mailer } from "../../lib/mailer"
import { AuthRepository } from "./auth.repository"
import type { LoginInput } from "./auth.schema"
import {
  buildActivationUrl,
  formatExpiryWib,
  formatRemainingTime,
  issueActivationToken,
  withActivationAccount,
} from "../../utils/activation"

function extractBiroData(account: any) {
  const beBiro = account?.owned_biro?.[0] || account?.biro || null
  if (!beBiro) return null
  return {
    id: beBiro.id,
    nama_biro: beBiro.nama_biro,
    slug: beBiro.slug,
    warna_tema: beBiro.warna_tema || null,
    logoURI: beBiro.logoURI || null,
  }
}

export class AuthService {
  private repo: AuthRepository

  constructor(private fastify: FastifyInstance) {
    this.repo = new AuthRepository(fastify.prisma)
  }

  async lookupTenant(identifier: string) {
    if (!identifier || typeof identifier !== "string") {
      return { isBiro: false, biro: null }
    }
    const clean = identifier.trim().toLowerCase()
    if (clean.length < 3) {
      return { isBiro: false, biro: null }
    }

    try {
      const account = await this.repo.findByEmailOrName(clean)
      if (!account) {
        return { isBiro: false, biro: null }
      }

      const biroData = extractBiroData(account)
      if (!biroData) {
        return { isBiro: false, biro: null }
      }

      return {
        isBiro: true,
        biro: biroData,
      }
    } catch {
      return { isBiro: false, biro: null }
    }
  }

  async loginWithGoogle(credential: string, rememberMe?: boolean) {
    if (!credential || typeof credential !== "string") {
      throw Object.assign(new Error("Token credential Google tidak valid"), {
        statusCode: 400,
      })
    }

    let email: string | undefined

    // Mode development / testing support mock token
    const isMock =
      process.env.NODE_ENV !== "production" && credential.startsWith("mock-google-token:")

    if (isMock) {
      email = credential.replace("mock-google-token:", "").trim().toLowerCase()
    } else {
      const clientId = env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID
      try {
        const client = new OAuth2Client(clientId)
        const ticket = await client.verifyIdToken({
          idToken: credential,
          audience: clientId ? [clientId] : undefined,
        })
        const payload = ticket.getPayload()
        if (!payload || !payload.email) {
          throw new Error("Token Google tidak berisi email yang valid")
        }
        email = payload.email.toLowerCase()
      } catch (err: any) {
        throw Object.assign(
          new Error("Token Google tidak valid atau telah kedaluwarsa"),
          { statusCode: 401 }
        )
      }
    }

    if (!email) {
      throw Object.assign(
        new Error("Token Google tidak valid atau tidak berisi email"),
        { statusCode: 401 }
      )
    }

    // 1. Cek keberadaan akun di database (Hanya untuk akun yang sudah terdaftar)
    const account = await this.repo.findByEmail(email)
    if (!account) {
      throw Object.assign(
        new Error("Email Google belum terdaftar di Empathika. Silakan hubungi admin."),
        { statusCode: 401 }
      )
    }

    // 2. Cek apakah akun belum diaktivasi (Tolak dengan HTTP 403)
    if (!account.aktif || !account.password) {
      throw Object.assign(
        new Error("Akun Anda belum diaktivasi. Silakan lakukan aktivasi terlebih dahulu melalui tautan aktivasi yang telah dikirimkan oleh admin."),
        { statusCode: 403 }
      )
    }

    // 3. Akun aktif -> Terbitkan JWT resmi Empathika
    const expiresIn = rememberMe ? "7d" : "1d"
    const token = this.fastify.jwt.sign(
      {
        id: account.id,
        email: account.email,
        role: account.role,
        nama: account.nama,
        tokenVersion: account.tokenVersion ?? 1,
      },
      { expiresIn }
    )

    const biroData = extractBiroData(account)

    return {
      user: {
        id: account.id,
        nama: account.nama,
        email: account.email,
        role: account.role,
        id_biro: account.id_biro || biroData?.id || null,
        biro: biroData,
      },
      accessToken: token,
    }
  }

  async login(input: LoginInput) {
    const cleanEmail = (input.email || "").trim().toLowerCase()
    const account = await this.repo.findByEmail(cleanEmail)
    if (!account) {
      throw Object.assign(new Error("Email atau password yang Anda masukkan salah"), {
        statusCode: 401,
      })
    }

    if (!account.password) {
      throw Object.assign(
        new Error("Akun Anda belum diaktifkan. Silakan periksa tautan aktivasi di WhatsApp Anda."),
        { statusCode: 403 }
      )
    }

    if (!account.aktif) {
      throw Object.assign(
        new Error("Akun Anda telah dinonaktifkan atau belum aktif. Silakan hubungi admin."),
        { statusCode: 403 }
      )
    }

    let isPasswordValid = false
    try {
      isPasswordValid = await bcrypt.compare(input.password, account.password)
    } catch {
      isPasswordValid = false
    }

    if (!isPasswordValid && account.password === input.password) {
      isPasswordValid = true
    }

    if (!isPasswordValid) {
      throw Object.assign(new Error("Email atau password yang Anda masukkan salah"), {
        statusCode: 401,
      })
    }

    const expiresIn = input.rememberMe ? "7d" : "1d"
    const token = this.fastify.jwt.sign(
      {
        id: account.id,
        email: account.email,
        role: account.role,
        nama: account.nama,
      },
      { expiresIn }
    )

    const biroData = extractBiroData(account)

    return {
      user: {
        id: account.id,
        nama: account.nama,
        email: account.email,
        role: account.role,
        id_biro: account.id_biro || biroData?.id || null,
        biro: biroData,
      },
      accessToken: token,
    }
  }

  async checkActivation(token: string) {
    const account = await this.repo.findByActivationToken(token)
    if (!account) {
      throw Object.assign(
        new Error(
          "Tautan aktivasi tidak valid atau sudah tidak berlaku. Silakan hubungi admin untuk tautan baru."
        ),
        { statusCode: 400, errorCode: "TOKEN_INVALID", reason: "invalid", valid: false }
      )
    }

    if (account.aktif && account.password) {
      return {
        valid: false,
        alreadyActive: true,
        reason: "already_active",
        role: account.role,
        message: "Akun sudah aktif. Silakan masuk menggunakan kata sandi Anda.",
      }
    }

    if (account.token_aktivasi_exp && new Date() > new Date(account.token_aktivasi_exp)) {
      throw Object.assign(
        new Error("Tautan aktivasi telah kedaluwarsa. Silakan hubungi admin untuk tautan baru."),
        {
          statusCode: 400,
          errorCode: "TOKEN_EXPIRED",
          reason: "expired",
          valid: false,
          role: account.role,
        }
      )
    }

    return {
      valid: true,
      alreadyActive: false,
      reason: "ok",
      role: account.role,
      email: account.email,
    }
  }

  async setPassword(token: string, newPassword: string) {
    const account = await this.repo.findByActivationToken(token)
    if (!account) {
      throw Object.assign(
        new Error(
          "Tautan aktivasi tidak valid atau sudah tidak berlaku. Silakan hubungi admin untuk tautan baru."
        ),
        { statusCode: 400, errorCode: "TOKEN_INVALID" }
      )
    }

    if (account.aktif && account.password) {
      throw Object.assign(new Error("Akun sudah aktif. Silakan masuk menggunakan kata sandi Anda."), {
        statusCode: 409,
        errorCode: "ACCOUNT_ALREADY_ACTIVE",
        alreadyActive: true,
        role: account.role,
      })
    }

    if (account.token_aktivasi_exp && new Date() > new Date(account.token_aktivasi_exp)) {
      throw Object.assign(
        new Error("Tautan aktivasi telah kedaluwarsa. Silakan hubungi admin untuk tautan baru."),
        { statusCode: 400, errorCode: "TOKEN_EXPIRED", role: account.role }
      )
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)
    await this.repo.updatePasswordAndActivate(account.id, hashedPassword)

    const expiresIn = "1d"
    const accessToken = this.fastify.jwt.sign(
      {
        id: account.id,
        email: account.email,
        role: account.role,
        nama: account.nama,
      },
      { expiresIn }
    )

    const biroData = extractBiroData(account)

    return {
      success: true,
      message: "Kata sandi berhasil dibuat dan akun Anda telah aktif.",
      accessToken,
      user: {
        id: account.id,
        nama: account.nama,
        email: account.email,
        role: account.role,
        id_biro: account.id_biro || biroData?.id || null,
        biro: biroData,
      },
    }
  }

  async resendActivation(accountId: string) {
    const account = await this.repo.findById(accountId)
    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    // 1. Validasi jika akun sudah aktif (password sudah diset)
    if (account.aktif && account.password) {
      throw Object.assign(
        new Error("Akun sudah aktif. Generate ulang link aktivasi tidak diperlukan lagi."),
        {
          statusCode: 409,
          errorCode: "ACCOUNT_ALREADY_ACTIVE",
        }
      )
    }

    // 2. Validasi masa berlaku link aktivasi: tolak jika masih dalam masa 3 hari
    const now = Date.now()
    if (account.token_aktivasi && account.token_aktivasi_exp) {
      const expTime = new Date(account.token_aktivasi_exp).getTime()
      if (expTime > now) {
        const remainingMs = expTime - now
        const remainingStr = formatRemainingTime(remainingMs)
        const expDateFormatted = formatExpiryWib(account.token_aktivasi_exp)

        throw Object.assign(
          new Error(
            `Link aktivasi masih berlaku. Generate ulang baru bisa dilakukan setelah ${expDateFormatted}.`
          ),
          {
            statusCode: 429,
            errorCode: "LINK_STILL_ACTIVE",
            tokenExpiredAt: new Date(account.token_aktivasi_exp).toISOString(),
            remainingSeconds: Math.ceil(remainingMs / 1000),
            remainingFormatted: remainingStr,
          }
        )
      }
    }

    // 3. Buat token baru masa aktif 3 hari
    const { token: newToken, expiresAt: newExpiry } = issueActivationToken()

    await this.repo.updateActivationToken(account.id, newToken, newExpiry)

    const updated = {
      ...account,
      token_aktivasi: newToken,
      token_aktivasi_exp: newExpiry,
    }

    return {
      success: true,
      message: "Tautan aktivasi baru berhasil dibuat",
      token: newToken,
      tokenExpiredAt: newExpiry.toISOString(),
      activationUrl: buildActivationUrl(newToken),
      account: withActivationAccount({
        ...updated,
        password: account.password,
      }),
    }
  }

  async getProfile(userId: string) {
    const user = await this.repo.findById(userId)
    if (!user) {
      throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 })
    }
    const biroData = extractBiroData(user)
    return {
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
        id_biro: user.id_biro || biroData?.id || null,
        biro: biroData,
      },
    }
  }

  async forgotPassword(email: string) {
    const cleanEmail = email.trim().toLowerCase()
    const account = await this.repo.findByEmail(cleanEmail)

    if (account) {
      const token = this.fastify.jwt.sign(
        {
          sub: account.id,
          purpose: "reset-password",
          tv: account.tokenVersion ?? 1,
        },
        { expiresIn: "30m" }
      )

      const baseUrl = env.FRONTEND_URL.replace(/\/+$/, "")
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`

      await mailer.send({
        to: account.email,
        subject: "Atur Ulang Kata Sandi - Empathika",
        html: `
          <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 520px; margin: 0 auto; line-height: 1.6;">
            <h2 style="color: #111827; font-size: 20px; margin-bottom: 12px;">Permintaan Atur Ulang Kata Sandi</h2>
            <p>Halo ${account.nama || "Pengguna"},</p>
            <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Empathika Anda. Silakan klik tombol di bawah ini untuk membuat kata sandi baru:</p>
            <p style="margin: 24px 0;">
              <a href="${resetUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
                Atur Ulang Kata Sandi
              </a>
            </p>
            <p style="font-size: 13px; color: #6b7280;">Tautan ini hanya berlaku selama 30 menit dan hanya dapat digunakan satu kali. Jika Anda tidak merasa mengajukan permintaan ini, abaikan email ini.</p>
          </div>
        `,
      })
    }

    return {
      success: true,
      message: "Jika email terdaftar, tautan atur ulang kata sandi telah dikirim ke email Anda.",
    }
  }

  async resetPassword(token: string, newPassword: string) {
    let payload: { sub?: string; purpose?: string; tv?: number }
    try {
      payload = this.fastify.jwt.verify<{ sub?: string; purpose?: string; tv?: number }>(token)
    } catch {
      throw Object.assign(
        new Error("Tautan atur ulang kata sandi tidak valid atau telah kedaluwarsa."),
        { statusCode: 400 }
      )
    }

    if (payload.purpose !== "reset-password" || !payload.sub) {
      throw Object.assign(new Error("Token atur ulang kata sandi tidak valid."), {
        statusCode: 400,
      })
    }

    const account = await this.repo.findById(payload.sub)
    if (!account || (account.tokenVersion ?? 1) !== payload.tv) {
      throw Object.assign(
        new Error("Tautan atur ulang kata sandi sudah tidak berlaku atau telah digunakan."),
        { statusCode: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10)
    await this.repo.updatePasswordByReset(account.id, hashedPassword)

    return {
      success: true,
      message: "Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.",
    }
  }
}
