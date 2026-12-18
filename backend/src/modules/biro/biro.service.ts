import type { PrismaClient, Prisma } from "@prisma/client"
import type { FastifyInstance } from "fastify"
import { withActivationAccount, issueActivationToken } from "../../utils/activation"
import bcrypt from "bcrypt"
import type { CreateBiroInput, UpdateBiroProfileInput } from "./biro.schema"
import { parseDateString, formatDateToString, formatTimeToString } from "../../utils/date-time"
import { generateOrderId, normalizePhoneNumber } from "../../utils"
import { BookingService } from "../booking/booking.service"
import type { GetAdminJadwalQuery } from "../booking/booking.schema"
import type {
  UpdateBiroAccountInput,
  GetPublicBiroPsikologQuery,
  GetPublicBiroLayananQuery,
  GetPublicBiroJadwalQuery,
  CreatePublicBiroBookingInput,
  SendPublicBiroContactInput,
  UpdateBiroGalleryInput,
} from "./biro.schema"

export class BiroService {
  private bookingService: BookingService

  constructor(private prisma: PrismaClient, fastify?: FastifyInstance) {
    this.bookingService = new BookingService(fastify || ({ prisma } as any))
  }

  // ==========================================
  // MANAJEMEN AKUN INTERNAL BIRO (PORTAL/ADMIN)
  // ==========================================

  async updateAccount(accountId: string, input: UpdateBiroAccountInput) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    })

    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    if (account.role !== "BIRO") {
      throw Object.assign(new Error("Akses ditolak: Hanya akun biro yang dapat menggunakan layanan ini"), {
        statusCode: 403,
      })
    }

    const updateData: { email?: string; password?: string } = {}

    // 1. Validasi & Ganti Email
    if (input.email && input.email !== account.email) {
      const existingEmail = await this.prisma.account.findUnique({
        where: { email: input.email },
      })
      if (existingEmail) {
        throw Object.assign(new Error("Email sudah terdaftar oleh akun lain"), { statusCode: 409 })
      }
      updateData.email = input.email
    }

    // 2. Validasi & Ganti Password
    if (input.passwordBaru) {
      if (!input.passwordLama && account.password) {
        throw Object.assign(new Error("Password lama wajib disertakan untuk konfirmasi perubahan password"), {
          statusCode: 400,
        })
      }

      if (account.password && input.passwordLama) {
        const isMatch = await bcrypt.compare(input.passwordLama, account.password)
        if (!isMatch) {
          throw Object.assign(new Error("Password lama salah"), { statusCode: 400 })
        }
      }

      updateData.password = await bcrypt.hash(input.passwordBaru, 10)
    }

    if (Object.keys(updateData).length === 0) {
      throw Object.assign(new Error("Tidak ada data yang diubah"), { statusCode: 400 })
    }

    const updatedAccount = await this.prisma.account.update({
      where: { id: accountId },
      data: updateData,
      select: {
        id: true,
        nama: true,
        email: true,
        role: true,
        updatedAt: true,
      },
    })

    return {
      success: true,
      message: "Data akun biro berhasil diperbarui",
      data: updatedAccount,
    }
  }

  async getAccount(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        nama: true,
        email: true,
        role: true,
        no_telepon: true,
        aktif: true,
        password: true,
        token_aktivasi: true,
        token_aktivasi_exp: true,
        id_biro: true,
        biro: {
          select: {
            id: true,
            nama_biro: true,
            slug: true,
            status: true,
            logoURI: true,
            warna_tema: true,
            alamat: true,
            deskripsi: true,
            no_telepon: true,
          },
        },
        owned_biro: {
          select: {
            id: true,
            nama_biro: true,
            slug: true,
            status: true,
            logoURI: true,
            warna_tema: true,
            alamat: true,
            deskripsi: true,
            no_telepon: true,
          },
        },
        createdAt: true,
        updatedAt: true,
      } as any,
    })

    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    return {
      success: true,
      data: withActivationAccount(account),
    }
  }

  async resolveBiroIdFromAccount(accountId: string): Promise<string> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        id_biro: true,
        biro: { select: { id: true } },
        owned_biro: { select: { id: true } },
      },
    })

    if (account?.owned_biro && account.owned_biro.length > 0) {
      return account.owned_biro[0].id
    }
    if (account?.id_biro) {
      return account.id_biro
    }
    if (account?.biro?.id) {
      return account.biro.id
    }

    const biro = await this.prisma.biro.findFirst({
      where: {
        OR: [
          { id_account: accountId },
          { id: accountId },
        ],
      },
      select: { id: true },
    })

    if (!biro) {
      throw Object.assign(new Error("Data biro tidak ditemukan untuk akun ini"), { statusCode: 404 })
    }

    return biro.id
  }

  /**
   * Mengambil sesi hari ini dan grid slot jadwal KHUSUS biro yang login.
   * Klien Empathika dan klien biro lain secara murni terisolasi dan tidak akan masuk.
   */
  async getBiroJadwal(accountId: string, query: GetAdminJadwalQuery) {
    const biroId = await this.resolveBiroIdFromAccount(accountId)
    return this.bookingService.getJadwalOverview({
      ...query,
      biroId,
      id_biro: biroId,
    })
  }

  /**
   * Mengambil daftar klien naungan biro yang login (mencakup Konseling, Psikotes, dan Event).
   * Terisolasi ketat berdasarkan id_biro dan transaksi.id_biro_tenant.
   */
  async getBiroClients(accountId: string) {
    const biro = await this.resolveBiroForAccount(accountId)

    const clients = await this.prisma.client.findMany({
      where: {
        OR: [
          { id_biro: biro.id },
          { transaksi: { some: { id_biro_tenant: biro.id } } },
        ],
      },
      include: {
        booking_konsultasi: {
          where: {
            OR: [
              { transaksi: { id_biro_tenant: biro.id } },
              { AND: [{ transaksi: null }, { client: { id_biro: biro.id } }] },
            ],
          },
          include: {
            layanan: { select: { nama: true } },
            jadwal: {
              select: {
                tanggal: true,
                jam_mulai: true,
                psikolog: { select: { nama_gelar: true } },
              },
            },
            transaksi: { select: { status_pembayaran: true, id_biro_tenant: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        booking_psikotes: {
          where: {
            OR: [
              { transaksi: { id_biro_tenant: biro.id } },
              { AND: [{ transaksi: null }, { client: { id_biro: biro.id } }] },
            ],
          },
          include: {
            paket: {
              select: {
                judul: true,
                alat_ukur: { select: { nama: true, kode: true } },
              },
            },
            psikolog: { select: { nama_gelar: true } },
            transaksi: { select: { status_pembayaran: true, id_biro_tenant: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        booking_event: {
          where: {
            transaksi: { id_biro_tenant: biro.id },
          },
          include: {
            event: { select: { judul: true, tanggal: true } },
            transaksi: { select: { status_pembayaran: true, id_biro_tenant: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        transaksi: {
          where: {
            OR: [
              { id_biro_tenant: biro.id },
              { client: { id_biro: biro.id } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
      orderBy: { createdAt: "desc" },
    })

    const formatTanggal = (date?: Date | string | null) => {
      if (!date) return "-"
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(date))
    }

    const mappedClients = clients.map((client) => {
      const latestKonsultasi = client.booking_konsultasi[0]
      const latestPsikotes = client.booking_psikotes[0]
      const latestEvent = client.booking_event[0]

      const candidates: Array<{ type: "konsultasi" | "psikotes" | "event"; date: number }> = []
      if (latestKonsultasi) {
        candidates.push({ type: "konsultasi", date: new Date(latestKonsultasi.createdAt).getTime() })
      }
      if (latestPsikotes) {
        candidates.push({ type: "psikotes", date: new Date(latestPsikotes.createdAt).getTime() })
      }
      if (latestEvent) {
        candidates.push({ type: "event", date: new Date(latestEvent.createdAt).getTime() })
      }
      candidates.sort((a, b) => b.date - a.date)
      const latestType = candidates[0]?.type

      const hasPendingPayment =
        client.transaksi.some((t) => t.status_pembayaran === "PENDING") ||
        client.booking_konsultasi.some((b) => b.status === "PENDING") ||
        client.booking_event.some((b) => b.status === "PENDING")

      const totalBookings =
        client.booking_konsultasi.length +
        client.booking_psikotes.length +
        client.booking_event.length

      const allCompleted =
        totalBookings > 0 &&
        client.booking_konsultasi.every((b) => b.status === "COMPLETED" || b.status === "CANCELLED") &&
        client.booking_psikotes.every((b) => b.status_pengerjaan === "SELESAI") &&
        client.booking_event.every((b) => b.status === "COMPLETED" || b.status === "CANCELLED")

      const status: "Aktif" | "Menunggu Pembayaran" | "Selesai" = hasPendingPayment
        ? "Menunggu Pembayaran"
        : allCompleted
          ? "Selesai"
          : "Aktif"

      let layanan = "Klien Terdaftar"
      let fokusKonseling = "Belum ada riwayat layanan"
      let psikologPendamping = "-"
      let metode: "Online" | "Offline" = "Online"
      let sesiTerakhir = formatTanggal(client.createdAt)
      let catatanKhusus: string | undefined

      if (latestType === "psikotes" && latestPsikotes) {
        layanan = `Psikotes: ${latestPsikotes.paket?.judul || "Asesmen Psikotes"}`
        fokusKonseling = latestPsikotes.paket?.alat_ukur?.nama
          ? `Tes ${latestPsikotes.paket.alat_ukur.nama}`
          : "Asesmen Psikotes Online"
        psikologPendamping =
          latestPsikotes.psikolog?.nama_gelar || "Sistem Otomatis"
        metode = "Online"
        sesiTerakhir = formatTanggal(latestPsikotes.createdAt)
        catatanKhusus = `Status Psikotes: ${latestPsikotes.status_pengerjaan.replace(/_/g, " ")}`
      } else if (latestType === "konsultasi" && latestKonsultasi) {
        layanan = latestKonsultasi.layanan?.nama || "Konseling"
        fokusKonseling =
          latestKonsultasi.deskripsi_trauma || latestKonsultasi.layanan?.nama || "Konseling Psikologi"
        psikologPendamping = latestKonsultasi.jadwal?.psikolog?.nama_gelar || "-"
        metode = latestKonsultasi.metode === "OFFLINE" ? "Offline" : "Online"
        sesiTerakhir = formatTanggal(latestKonsultasi.jadwal?.tanggal || latestKonsultasi.createdAt)
        if (latestKonsultasi.deskripsi_trauma) {
          catatanKhusus = latestKonsultasi.deskripsi_trauma
        }
      } else if (latestType === "event" && latestEvent) {
        layanan = `Event: ${latestEvent.event?.judul || "Workshop / Event"}`
        fokusKonseling = "Peserta Event / Workshop"
        psikologPendamping = "-"
        metode = "Online"
        sesiTerakhir = formatTanggal(latestEvent.event?.tanggal || latestEvent.createdAt)
      }

      return {
        id: client.id,
        biroId: biro.id,
        biroName: biro.nama_biro,
        clientCode: `KLN-${client.id.slice(0, 6).toUpperCase()}`,
        nama: client.nama,
        email: "-",
        telepon: client.no_telepon || "-",
        usia: client.usia ?? 0,
        status,
        fokusKonseling,
        totalSesi: totalBookings,
        sesiTerakhir,
        psikologPendamping,
        layanan,
        jenisLayanan: latestType || "konsultasi",
        metode,
        tanggalBergabung: formatTanggal(client.createdAt),
        catatanKhusus,
      }
    })

    return {
      success: true,
      data: mappedClients,
    }
  }

  async getAllBiroAccounts() {
    const accounts = await this.prisma.account.findMany({
      where: { role: "BIRO" },
      select: {
        id: true,
        nama: true,
        email: true,
        role: true,
        no_telepon: true,
        aktif: true,
        password: true,
        token_aktivasi: true,
        token_aktivasi_exp: true,
        id_biro: true,
        biro: {
          select: {
            id: true,
            nama_biro: true,
            slug: true,
            status: true,
            logoURI: true,
            warna_tema: true,
            alamat: true,
            deskripsi: true,
            no_telepon: true,
          },
        },
        owned_biro: {
          select: {
            id: true,
            nama_biro: true,
            slug: true,
            status: true,
            logoURI: true,
            warna_tema: true,
            alamat: true,
            deskripsi: true,
            no_telepon: true,
          },
        },
        createdAt: true,
      } as any,
      orderBy: { createdAt: "desc" },
    })

    return {
      success: true,
      data: accounts.map((item) => withActivationAccount(item)),
    }
  }

  async getBiroById(accountId: string) {
    const biroSelect = {
      id: true,
      nama_biro: true,
      slug: true,
      status: true,
      logoURI: true,
      warna_tema: true,
      alamat: true,
      deskripsi: true,
      no_telepon: true,
    }

    let account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        nama: true,
        email: true,
        role: true,
        no_telepon: true,
        aktif: true,
        password: true,
        token_aktivasi: true,
        token_aktivasi_exp: true,
        id_biro: true,
        biro: { select: biroSelect },
        owned_biro: { select: biroSelect },
        createdAt: true,
        updatedAt: true,
      } as any,
    })

    if (!account) {
      const biroData = await this.prisma.biro.findFirst({
        where: {
          OR: [{ id: accountId }, { slug: accountId }],
        },
        select: {
          id_account: true,
        },
      })
      if (biroData?.id_account) {
        account = await this.prisma.account.findUnique({
          where: { id: biroData.id_account },
          select: {
            id: true,
            nama: true,
            email: true,
            role: true,
            no_telepon: true,
            aktif: true,
            password: true,
            token_aktivasi: true,
            token_aktivasi_exp: true,
            id_biro: true,
            biro: { select: biroSelect },
            owned_biro: { select: biroSelect },
            createdAt: true,
            updatedAt: true,
          } as any,
        })
      }
    }

    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    if ((account as any).role !== "BIRO") {
      throw Object.assign(new Error("Akun ini bukan akun Biro"), { statusCode: 400 })
    }

    return {
      success: true,
      data: withActivationAccount(account),
    }
  }

  async createBiro(input: CreateBiroInput) {
    // Validasi email belum terdaftar
    const existingEmail = await this.prisma.account.findUnique({
      where: { email: input.email.trim().toLowerCase() },
    })
    if (existingEmail) {
      throw Object.assign(new Error(`Email "${input.email}" sudah digunakan oleh akun lain`), { statusCode: 409 })
    }

    // Validasi slug belum dipakai
    const existingSlug = await this.prisma.biro.findUnique({
      where: { slug: input.slug },
    })
    if (existingSlug) {
      throw Object.assign(new Error(`Slug "${input.slug}" sudah digunakan oleh biro lain`), { statusCode: 409 })
    }

    let activationToken: string
    let activationExpiry: Date

    if (input.tokenAktivasi) {
      activationToken = input.tokenAktivasi
      activationExpiry = input.tokenExpiredAt ? new Date(input.tokenExpiredAt) : issueActivationToken().expiresAt
    } else {
      const issued = issueActivationToken()
      activationToken = issued.token
      activationExpiry = issued.expiresAt
    }

    // Buat account BIRO dulu, lalu biro-nya
    const account = await this.prisma.account.create({
      data: {
        nama: input.nama,
        email: input.email.trim().toLowerCase(),
        password: null,
        role: "BIRO",
        no_telepon: input.noTelepon || null,
        aktif: false,
        token_aktivasi: activationToken,
        token_aktivasi_exp: activationExpiry,
      },
    })

    const biro = await this.prisma.biro.create({
      data: {
        nama_biro: input.nama,
        slug: input.slug,
        id_account: account.id,
        logoURI: input.logoURI || null,
        warna_tema: input.warnaIdentitas || null,
        alamat: input.alamat || null,
        deskripsi: input.deskripsi || null,
        no_telepon: input.noTelepon || null,
        bank_code: input.bank_code ?? input.bankCode ?? null,
        nomor_rekening: input.nomor_rekening ?? input.nomorRekening ?? null,
        nama_pemilik_rek: input.nama_pemilik_rek ?? input.namaPemilikRekening ?? null,
        status: "PENDING",
      },
    })

    // Hubungkan akun sebagai owner biro (sekaligus staff jika diperlukan)
    // Account sudah jadi owner via owned_biro relation

    return {
      success: true,
      message: "Akun biro berhasil dibuat. Link aktivasi telah digenerate.",
      data: {
        ...withActivationAccount(account),
        biro: {
          id: biro.id,
          nama_biro: biro.nama_biro,
          slug: biro.slug,
          status: biro.status,
          logoURI: biro.logoURI,
          warna_tema: biro.warna_tema,
          alamat: biro.alamat,
          deskripsi: biro.deskripsi,
        },
      },
    }
  }

  async updateBiroProfile(accountId: string, input: UpdateBiroProfileInput) {
    let account = await this.prisma.account.findUnique({
      where: { id: accountId },
      include: {
        owned_biro: true,
        biro: true,
      },
    } as any)

    if (!account) {
      const biroData = await this.prisma.biro.findFirst({
        where: {
          OR: [{ id: accountId }, { slug: accountId }],
        },
        include: {
          owner: {
            include: {
              owned_biro: true,
              biro: true,
            },
          },
        },
      })
      if (biroData?.owner) {
        account = biroData.owner
      }
    }

    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    if ((account as any).role !== "BIRO") {
      throw Object.assign(new Error("Akun ini bukan akun Biro"), { statusCode: 400 })
    }

    let biro = (account as any).owned_biro?.[0] || (account as any).biro
    if (!biro) {
      biro = await this.prisma.biro.findFirst({
        where: {
          OR: [
            { id_account: account.id },
            { id: account.id_biro || undefined },
            { id: accountId },
          ],
        },
      })
    }

    if (!biro && input.nama) {
      const baseSlug = (input.slug || input.nama)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
      biro = await this.prisma.biro.create({
        data: {
          id_account: account.id,
          nama_biro: input.nama.trim(),
          slug: baseSlug,
          alamat: input.alamat ? input.alamat.trim() : null,
          deskripsi: input.deskripsi ? input.deskripsi.trim() : null,
          warna_tema: input.warnaIdentitas ? input.warnaIdentitas.trim().toUpperCase() : "#561269",
          logoURI: input.logoURI || null,
          no_telepon: input.noTelepon ? input.noTelepon.trim() : null,
          status: "ACTIVE",
        },
      })
      await this.prisma.account.update({
        where: { id: account.id },
        data: { id_biro: biro.id },
      })
    }

    // Update email jika berubah
    if (input.email && input.email.trim().toLowerCase() !== account.email.toLowerCase()) {
      const existingEmail = await this.prisma.account.findUnique({
        where: { email: input.email.trim().toLowerCase() },
      })
      if (existingEmail && existingEmail.id !== account.id) {
        throw Object.assign(new Error("Email sudah digunakan oleh akun lain"), { statusCode: 409 })
      }
    }

    // Update slug jika berubah
    const cleanSlug = input.slug ? input.slug.trim().toLowerCase() : undefined
    if (cleanSlug && biro && cleanSlug !== biro.slug) {
      const existingSlug = await this.prisma.biro.findUnique({ where: { slug: cleanSlug } })
      if (existingSlug && existingSlug.id !== biro.id) {
        throw Object.assign(new Error("Slug sudah digunakan oleh biro lain"), { statusCode: 409 })
      }
    }

    // Update account
    const accountUpdateData: any = {}
    if (input.nama !== undefined) accountUpdateData.nama = input.nama.trim()
    if (input.email !== undefined) accountUpdateData.email = input.email.trim().toLowerCase()
    if (input.noTelepon !== undefined) accountUpdateData.no_telepon = input.noTelepon ? input.noTelepon.trim() : null
    if (input.status === "ACTIVE") {
      accountUpdateData.aktif = true
    } else if (input.status === "INACTIVE" || input.status === "SUSPENDED") {
      accountUpdateData.aktif = false
    }

    if (Object.keys(accountUpdateData).length > 0) {
      await this.prisma.account.update({ where: { id: account.id }, data: accountUpdateData })
    }

    // Update biro
    if (biro) {
      const biroUpdateData: any = {}
      if (input.nama !== undefined) biroUpdateData.nama_biro = input.nama.trim()
      if (cleanSlug !== undefined) biroUpdateData.slug = cleanSlug
      if (input.alamat !== undefined) biroUpdateData.alamat = input.alamat ? input.alamat.trim() : null
      if (input.deskripsi !== undefined) biroUpdateData.deskripsi = input.deskripsi ? input.deskripsi.trim() : null
      if (input.warnaIdentitas !== undefined) {
        biroUpdateData.warna_tema = input.warnaIdentitas ? input.warnaIdentitas.trim().toUpperCase() : null
      }
      if (input.logoURI !== undefined) biroUpdateData.logoURI = input.logoURI || null
      if (input.status !== undefined) biroUpdateData.status = input.status
      if (input.noTelepon !== undefined) biroUpdateData.no_telepon = input.noTelepon ? input.noTelepon.trim() : null
      if (input.bank_code !== undefined || input.bankCode !== undefined) {
        biroUpdateData.bank_code = input.bank_code ?? input.bankCode ?? null
      }
      if (input.nomor_rekening !== undefined || input.nomorRekening !== undefined) {
        biroUpdateData.nomor_rekening = input.nomor_rekening ?? input.nomorRekening ?? null
      }
      if (input.nama_pemilik_rek !== undefined || input.namaPemilikRekening !== undefined) {
        biroUpdateData.nama_pemilik_rek = input.nama_pemilik_rek ?? input.namaPemilikRekening ?? null
      }

      if (Object.keys(biroUpdateData).length > 0) {
        await this.prisma.biro.update({ where: { id: biro.id }, data: biroUpdateData })
      }

      // Pastikan account.id_biro sinkron
      if (!account.id_biro || account.id_biro !== biro.id) {
        await this.prisma.account.update({
          where: { id: account.id },
          data: { id_biro: biro.id },
        })
      }
    }

    const updatedAccount = await this.getBiroById(account.id)

    return {
      success: true,
      message: "Profil biro berhasil diperbarui dan disinkronkan",
      data: updatedAccount.data,
    }
  }



  /**
   * Helper pencarian biro berdasarkan slug yang fleksibel:
   * Mendukung 'niscan' maupun 'biro-niscan' agar URL subdomain tidak gagal saat dicari.
   */
  private async findBiroBySlugFlexible(slug: string, options?: any): Promise<any> {
    let biro: any = await this.prisma.biro.findUnique({
      where: { slug },
      ...(options || {}),
    })

    if (!biro) {
      const alternateSlug = slug.startsWith("biro-") ? slug.replace(/^biro-/, "") : `biro-${slug}`
      biro = await this.prisma.biro.findUnique({
        where: { slug: alternateSlug },
        ...(options || {}),
      })
    }
    return biro
  }

  /**
   * 1. Mengambil detail informasi profil publik biro berdasarkan slug
   */
  async getPublicBiroBySlug(slug: string) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      include: {
        owner: {
          select: {
            nama: true,
            email: true,
            no_telepon: true,
          },
        },
        _count: {
          select: {
            staff: true,
            clients: true,
          },
        },
      },
    })

    if (!biro) {
      throw Object.assign(new Error("Biro tidak ditemukan"), { statusCode: 404 })
    }

    if (biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(
        new Error("Website biro sedang tidak aktif atau dinonaktifkan oleh administrator"),
        { statusCode: 403 }
      )
    }

    // Hitung total tenaga ahli yang berafiliasi / tersedia
    const totalPsikolog = await this.prisma.psikolog.count({
      where: {
        status: "ACTIVE",
        OR: [
          { account: { id_biro: biro.id } },
          { account: { id_biro: null } },
        ],
      },
    })

    const totalLayanan = await this.prisma.layanan.count({
      where: { aktif: true },
    })

    return {
      success: true,
      data: {
        id: biro.id,
        nama_biro: biro.nama_biro,
        slug: biro.slug,
        alamat: biro.alamat,
        deskripsi: biro.deskripsi,
        no_telepon: biro.no_telepon,
        website_url: biro.website_url,
        logoURI: biro.logoURI,
        warna_tema: biro.warna_tema,
        status: biro.status,
        createdAt: biro.createdAt,
        owner: biro.owner,
        statistik: {
          total_psikolog: totalPsikolog,
          total_layanan: totalLayanan,
          total_klien_terdaftar: biro._count.clients,
        },
      },
    }
  }

  /**
   * 2. Mengambil daftar psikolog / konselor yang bertugas di biro
   */
  async getPublicBiroPsikolog(slug: string, query?: GetPublicBiroPsikologQuery) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, status: true, nama_biro: true },
    })

    if (!biro) {
      throw Object.assign(new Error("Biro tidak ditemukan"), { statusCode: 404 })
    }

    if (biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Website biro sedang tidak aktif"), { statusCode: 403 })
    }

    const whereFilter: any = {
      status: "ACTIVE",
    }

    if (query?.kategori && query.kategori !== "semua") {
      whereFilter.kategori = query.kategori
    }

    if (query?.spesialisasi) {
      whereFilter.spesialisasi = {
        nama: { contains: query.spesialisasi, mode: "insensitive" },
      }
    }

    if (query?.search) {
      whereFilter.OR = [
        { nama_gelar: { contains: query.search, mode: "insensitive" } },
        { keahlian: { contains: query.search, mode: "insensitive" } },
        { bio: { contains: query.search, mode: "insensitive" } },
      ]
    }

    // Cek tenaga ahli yang secara spesifik berafiliasi dengan biro ini
    let psikologs = await this.prisma.psikolog.findMany({
      where: {
        ...whereFilter,
        account: { id_biro: biro.id },
      },
      include: {
        spesialisasi: true,
        account: {
          select: {
            id: true,
            nama: true,
            email: true,
            foto: true,
            no_telepon: true,
            link_maps: true,
            instagram: true,
            tiktok: true,
            linkedin: true,
          },
        },
      },
      orderBy: { jumlah_sesi: "desc" },
    })

    // Jika biro belum menghubungkan staf khusus, fallback ke tenaga ahli platform yang tersedia
    if (psikologs.length === 0) {
      psikologs = await this.prisma.psikolog.findMany({
        where: whereFilter,
        include: {
          spesialisasi: true,
          account: {
            select: {
              id: true,
              nama: true,
              email: true,
              foto: true,
              no_telepon: true,
              link_maps: true,
              instagram: true,
              tiktok: true,
              linkedin: true,
            },
          },
        },
        orderBy: { jumlah_sesi: "desc" },
      })
    }

    return {
      success: true,
      data: psikologs.map((p) => ({
        id: p.id,
        nama_gelar: p.nama_gelar,
        kategori: p.kategori,
        spesialisasi: p.spesialisasi.nama,
        foto: p.foto || p.account?.foto,
        keahlian: p.keahlian,
        bio: p.bio,
        quote: p.quote,
        pendidikan: p.pendidikan,
        pengalaman_tahun: p.pengalaman_tahun,
        tarif_per_jam: Number(p.tarif_per_jam),
        jumlah_sesi: p.jumlah_sesi,
        jenis_kelamin: p.jenis_kelamin,
        status: p.status,
        social_media: {
          instagram: p.instagram || p.account?.instagram,
          tiktok: p.account?.tiktok,
          linkedin: p.account?.linkedin,
        },
      })),
    }
  }

  /**
   * 3. Mengambil profil lengkap satu tenaga ahli di biro
   */
  async getPublicBiroPsikologDetail(slug: string, psikologId: string) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, status: true, nama_biro: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    const psikolog = await this.prisma.psikolog.findUnique({
      where: { id: psikologId },
      include: {
        spesialisasi: true,
        account: {
          select: {
            id: true,
            nama: true,
            email: true,
            foto: true,
            instagram: true,
            tiktok: true,
            linkedin: true,
          },
        },
      },
    })

    if (!psikolog || psikolog.status !== "ACTIVE") {
      throw Object.assign(new Error("Psikolog tidak ditemukan atau sedang tidak aktif"), { statusCode: 404 })
    }

    // Ambil slot jadwal tersedia terdekat (7 hari ke depan)
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    const slots = await this.prisma.jadwalSlot.findMany({
      where: {
        id_psikolog: psikolog.id,
        status: "TERSEDIA",
        tanggal: { gte: today },
      },
      orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
      take: 10,
    })

    return {
      success: true,
      data: {
        id: psikolog.id,
        nama_gelar: psikolog.nama_gelar,
        kategori: psikolog.kategori,
        spesialisasi: psikolog.spesialisasi.nama,
        foto: psikolog.foto || psikolog.account?.foto,
        keahlian: psikolog.keahlian,
        bio: psikolog.bio,
        quote: psikolog.quote,
        pendidikan: psikolog.pendidikan,
        pengalaman_tahun: psikolog.pengalaman_tahun,
        tarif_per_jam: Number(psikolog.tarif_per_jam),
        jumlah_sesi: psikolog.jumlah_sesi,
        jenis_kelamin: psikolog.jenis_kelamin,
        no_str: psikolog.no_str,
        no_sipp: psikolog.no_sipp,
        video_intro_url: psikolog.video_intro_url,
        video_thumbnail: psikolog.video_thumbnail,
        video_duration: psikolog.video_duration,
        profil_lengkap: psikolog.profil_lengkap,
        jadwal_tersedia_terdekat: slots.map((s) => ({
          id: s.id,
          tanggal: formatDateToString(s.tanggal),
          jam_mulai: formatTimeToString(s.jam_mulai),
          jam_selesai: formatTimeToString(s.jam_selesai),
          tipe_jadwal: s.tipe_jadwal,
        })),
      },
    }
  }

  /**
   * 4. Mengambil daftar layanan yang disediakan di website biro
   */
  async getPublicBiroLayanan(slug: string, query?: GetPublicBiroLayananQuery) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, status: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    const where: any = { aktif: true }
    if (query?.kategori && query.kategori !== "semua") {
      where.kategori = query.kategori
    }

    const layanans = await this.prisma.layanan.findMany({
      where,
      orderBy: { createdAt: "asc" },
    })

    return {
      success: true,
      data: layanans.map((l) => ({
        id: l.id,
        nama: l.nama,
        kategori: l.kategori,
        metode: l.metode,
        deskripsi: l.deskripsi,
        harga_weekday: Number(l.harga_weekday),
        harga_weekend: Number(l.harga_weekend),
        banner_url: l.banner_url,
      })),
    }
  }

  /**
   * 5. Mengambil slot jadwal ketersediaan untuk klien di website biro
   */
  async getPublicBiroJadwal(slug: string, query: GetPublicBiroJadwalQuery) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, status: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    const where: Prisma.JadwalSlotWhereInput = {
      status: "TERSEDIA",
      tipe_jadwal: query.tipe_jadwal || "KONSULTASI",
    }

    if (query.tanggal) {
      where.tanggal = parseDateString(query.tanggal)
    } else {
      const today = new Date()
      today.setUTCHours(0, 0, 0, 0)
      where.tanggal = { gte: today }
    }

    if (query.id_psikolog) {
      where.id_psikolog = query.id_psikolog
    }

    const slots = await this.prisma.jadwalSlot.findMany({
      where,
      include: {
        psikolog: {
          select: {
            id: true,
            nama_gelar: true,
            kategori: true,
            foto: true,
            tarif_per_jam: true,
            spesialisasi: { select: { nama: true } },
          },
        },
      },
      orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
    })

    return {
      success: true,
      data: slots.map((s) => ({
        id: s.id,
        id_psikolog: s.id_psikolog,
        tanggal: formatDateToString(s.tanggal),
        jam_mulai: formatTimeToString(s.jam_mulai),
        jam_selesai: formatTimeToString(s.jam_selesai),
        tipe_jadwal: s.tipe_jadwal,
        psikolog: {
          id: s.psikolog.id,
          nama_gelar: s.psikolog.nama_gelar,
          kategori: s.psikolog.kategori,
          spesialisasi: s.psikolog.spesialisasi?.nama,
          foto: s.psikolog.foto,
          tarif_per_jam: Number(s.psikolog.tarif_per_jam),
        },
      })),
    }
  }

  /**
   * 6. Klien membuat booking konsultasi baru melalui website biro
   */
  async createPublicBiroBooking(slug: string, input: CreatePublicBiroBookingInput) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, slug: true, nama_biro: true, status: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    // Ambil slot jadwal
    const slot = await this.prisma.jadwalSlot.findUnique({
      where: { id: input.id_jadwal },
      include: { psikolog: true },
    })

    if (!slot) {
      throw Object.assign(new Error("Slot jadwal tidak ditemukan"), { statusCode: 404 })
    }

    if (slot.status !== "TERSEDIA") {
      throw Object.assign(new Error("Slot jadwal tersebut sudah terisi atau tidak tersedia"), { statusCode: 400 })
    }

    // Ambil layanan
    const layanan = await this.prisma.layanan.findUnique({
      where: { id: input.id_layanan },
    })

    if (!layanan || !layanan.aktif) {
      throw Object.assign(new Error("Layanan tidak ditemukan atau sedang tidak aktif"), { statusCode: 404 })
    }

    // Hitung rincian biaya: biaya layanan disesuaikan dengan aturan Empathika
    const dayOfWeek = slot.tanggal.getUTCDay()
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
    let subtotal = isWeekend ? Number(layanan.harga_weekend) : Number(layanan.harga_weekday)
    if (subtotal <= 0) {
      subtotal = Number(slot.psikolog.tarif_per_jam)
    }
    const biayaAdmin = 0 // Biaya layanan / payment gateway ditangani terpusat di sistem transaksi
    const total = subtotal + biayaAdmin

    // Eksekusi transaksi database secara atomik
    const bookingResult = await this.prisma.$transaction(async (tx) => {
      // 1. Temukan atau daftarkan klien dengan asosiasi id_biro (kombinasi nomor telepon DAN nama case-insensitive)
      const inputName = (input.klien.nama || '').trim()
      const rawPhone = (input.klien.no_telepon || '').trim()
      const standardizedPhone = normalizePhoneNumber(rawPhone) || rawPhone
      const digitsOnly = rawPhone.replace(/\D/g, '')

      const phoneConditions: Prisma.ClientWhereInput[] = rawPhone ? [
        { no_telepon: standardizedPhone },
        { no_telepon: rawPhone },
        ...(digitsOnly.length >= 8 ? [
          { no_telepon: digitsOnly },
          { no_telepon: '0' + (standardizedPhone.startsWith('62') ? standardizedPhone.slice(2) : digitsOnly) },
        ] : []),
      ] : []

      let client: any = null

      if (inputName && phoneConditions.length > 0) {
        client = await tx.client.findFirst({
          where: {
            AND: [
              { OR: phoneConditions },
              { nama: { equals: inputName, mode: 'insensitive' } },
            ],
          },
        })
      } else if (phoneConditions.length > 0) {
        client = await tx.client.findFirst({
          where: { OR: phoneConditions },
        })
      } else if (inputName) {
        client = await tx.client.findFirst({
          where: { nama: { equals: inputName, mode: 'insensitive' } },
        })
      }

      if (!client) {
        client = await tx.client.create({
          data: {
            nama: inputName || 'Klien',
            no_telepon: standardizedPhone || null,
            usia: input.klien.usia,
            jenis_kelamin: input.klien.jenis_kelamin,
            id_biro: biro.id,
          },
        })
      } else {
        const updateData: any = {}
        if (!client.id_biro) updateData.id_biro = biro.id
        if (standardizedPhone && client.no_telepon !== standardizedPhone) updateData.no_telepon = standardizedPhone
        if (input.klien.usia !== undefined && input.klien.usia !== null && input.klien.usia !== client.usia) updateData.usia = input.klien.usia
        if (input.klien.jenis_kelamin && input.klien.jenis_kelamin !== client.jenis_kelamin) updateData.jenis_kelamin = input.klien.jenis_kelamin
        if (Object.keys(updateData).length > 0) {
          client = await tx.client.update({
            where: { id: client.id },
            data: updateData,
          })
        }
      }

      // 2. Tandai slot jadwal sebagai SUDAH_DIBOOKING
      await tx.jadwalSlot.update({
        where: { id: slot.id },
        data: { status: "SUDAH_DIBOOKING" },
      })

      // 3. Buat pesanan booking konsultasi
      const kodePesanan = `BIR-${biro.slug.toUpperCase().slice(0, 3)}-${generateOrderId()}`
      const booking = await tx.bookingKonsultasi.create({
        data: {
          kode_pesanan: kodePesanan,
          id_client: client.id,
          id_layanan: layanan.id,
          id_jadwal: slot.id,
          metode: input.metode,
          deskripsi_trauma: input.deskripsi_trauma,
          status: "PENDING",
        },
        include: {
          client: true,
          layanan: true,
          jadwal: {
            include: {
              psikolog: {
                include: {
                  spesialisasi: true,
                },
              },
            },
          },
        },
      })

      // 4. Tambah counter jumlah sesi psikolog
      await tx.psikolog.update({
        where: { id: slot.id_psikolog },
        data: { jumlah_sesi: { increment: 1 } },
      }).catch(() => {})

      return { booking, client }
    })

    return {
      success: true,
      message: "Booking konsultasi di biro berhasil dibuat. Silakan selesaikan konfirmasi pembayaran.",
      data: {
        id_booking: bookingResult.booking.id,
        kode_pesanan: bookingResult.booking.kode_pesanan,
        biro: {
          id: biro.id,
          nama: biro.nama_biro,
          slug: biro.slug,
        },
        klien: {
          id: bookingResult.client.id,
          nama: bookingResult.client.nama,
          no_telepon: bookingResult.client.no_telepon,
        },
        layanan: {
          id: layanan.id,
          nama: layanan.nama,
          metode: bookingResult.booking.metode,
        },
        psikolog: {
          id: slot.psikolog.id,
          nama_gelar: slot.psikolog.nama_gelar,
          kategori: slot.psikolog.kategori,
        },
        jadwal: {
          tanggal: formatDateToString(slot.tanggal),
          jam_mulai: formatTimeToString(slot.jam_mulai),
          jam_selesai: formatTimeToString(slot.jam_selesai),
        },
        rincian_biaya: {
          subtotal,
          biaya_admin: biayaAdmin,
          total,
          status_pembayaran: "MENUNGGU_PEMBAYARAN",
          metode_pembayaran: "TRANSFER_BANK",
        },
        status_booking: bookingResult.booking.status,
        createdAt: bookingResult.booking.createdAt,
      },
    }
  }

  /**
   * 7. Klien mengecek status booking mereka menggunakan kode pesanan di website biro
   */
  async getPublicBiroBookingStatus(slug: string, kodePesanan: string) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, nama_biro: true, slug: true, status: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    const booking = await this.prisma.bookingKonsultasi.findUnique({
      where: { kode_pesanan: kodePesanan },
      include: {
        client: true,
        layanan: true,
        jadwal: {
          include: {
            psikolog: {
              include: { spesialisasi: true },
            },
          },
        },
      },
    })

    if (!booking) {
      throw Object.assign(new Error("Pesanan booking dengan kode tersebut tidak ditemukan"), { statusCode: 404 })
    }

    return {
      success: true,
      data: {
        id: booking.id,
        kode_pesanan: booking.kode_pesanan,
        biro: {
          nama_biro: biro.nama_biro,
          slug: biro.slug,
        },
        status_booking: booking.status,
        metode: booking.metode,
        klien: {
          nama: booking.client.nama,
          no_telepon: booking.client.no_telepon,
        },
        layanan: {
          nama: booking.layanan.nama,
          kategori: booking.layanan.kategori,
        },
        psikolog: {
          nama_gelar: booking.jadwal.psikolog.nama_gelar,
          spesialisasi: booking.jadwal.psikolog.spesialisasi.nama,
          foto: booking.jadwal.psikolog.foto,
        },
        jadwal: {
          tanggal: formatDateToString(booking.jadwal.tanggal),
          jam_mulai: formatTimeToString(booking.jadwal.jam_mulai),
          jam_selesai: formatTimeToString(booking.jadwal.jam_selesai),
        },
        createdAt: booking.createdAt,
      },
    }
  }

  /**
   * 8. Form kontak / pesan dari pengunjung website biro
   */
  async sendPublicBiroContact(slug: string, input: SendPublicBiroContactInput) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, nama_biro: true, slug: true, status: true, owner: { select: { email: true, nama: true } } },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    return {
      success: true,
      message: `Pesan Anda berhasil terkirim ke ${biro.nama_biro}. Tim kami akan segera menghubungi Anda melalui nomor kontak atau email yang diberikan.`,
      data: {
        biro: biro.nama_biro,
        pengirim: input.nama,
        kontak: input.no_telepon,
        subjek: input.subjek || "Konsultasi Awal Klien",
        dikirimPada: new Date().toISOString(),
      },
    }
  }

  // ==========================================
  // 3. GALERI FOTO KEGIATAN BIRO (6 SLOT)
  // ==========================================

  private async resolveBiroForAccount(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      include: {
        owned_biro: { take: 1 },
        biro: true,
      },
    } as any)

    if (!account) {
      throw Object.assign(new Error("Akun tidak ditemukan"), { statusCode: 404 })
    }

    if ((account as any).role !== "BIRO") {
      throw Object.assign(new Error("Akses ditolak: hanya akun Biro yang diizinkan"), { statusCode: 403 })
    }

    const biro = (account as any).owned_biro?.[0] || (account as any).biro
    if (!biro) {
      throw Object.assign(new Error("Data Biro untuk akun ini tidak ditemukan"), { statusCode: 404 })
    }

    return biro as { id: string; nama_biro: string; slug: string }
  }

  private static readonly DEFAULT_PUSAT_GALLERY: string[] = [
    "http://localhost:3001/uploads/9d944566-12e6-493c-900b-8b3575419f97.webp",
    "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=400&q=80",
    "http://localhost:3001/uploads/6f72e553-dfe8-4a63-96c5-1b85dacb90d9.webp",
    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80",
    "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=400&q=80",
    "http://localhost:3001/uploads/05db008d-3d99-40fb-8555-d8c3bb286440.webp",
  ]

  private async getDefaultPusatGallery(): Promise<string[]> {
    try {
      const pusatSetting = await (this.prisma as any).siteSetting.findUnique({
        where: { key: "tentang_kami" },
      })
      let val: any = pusatSetting?.value || {}
      if (typeof val === "string") {
        try {
          val = JSON.parse(val)
        } catch {
          val = {}
        }
      }
      const pusatArr = Array.isArray(val?.hero?.gallery) ? val.hero.gallery : []
      return Array.from({ length: 6 }, (_, i) => {
        const sanitized = this.sanitizeGalleryUrl(pusatArr[i])
        return sanitized || BiroService.DEFAULT_PUSAT_GALLERY[i]
      })
    } catch {
      return [...BiroService.DEFAULT_PUSAT_GALLERY]
    }
  }

  private sanitizeGalleryUrl(url: unknown): string {
    if (typeof url !== "string") return ""
    const trimmed = url.trim()
    if (!trimmed) return ""
    return /^(https?:\/\/|\/uploads\/|\/images\/|\/)/i.test(trimmed) ? trimmed : ""
  }

  private normalizeGalleryData(raw: any, fallbackGallery: string[] = BiroService.DEFAULT_PUSAT_GALLERY) {
    let val: any = raw || {}
    if (typeof raw === "string") {
      try {
        val = JSON.parse(raw)
      } catch {
        val = {}
      }
    }
    const arr = Array.isArray(val.gallery) ? val.gallery : Array.isArray(val) ? val : []
    return {
      gallery: Array.from({ length: 6 }, (_, i) => {
        const sanitized = this.sanitizeGalleryUrl(arr[i])
        return sanitized || fallbackGallery[i] || BiroService.DEFAULT_PUSAT_GALLERY[i]
      }),
      mengenalParagraf1: typeof val.mengenalParagraf1 === "string" ? val.mengenalParagraf1 : "",
      mengenalParagraf2: typeof val.mengenalParagraf2 === "string" ? val.mengenalParagraf2 : "",
    }
  }

  async getMyBiroGallery(accountId: string) {
    const biro = await this.resolveBiroForAccount(accountId)
    const [setting, fallbackGallery] = await Promise.all([
      (this.prisma as any).siteSetting.findUnique({
        where: { key: `galeri_biro:${biro.id}` },
      }),
      this.getDefaultPusatGallery(),
    ])

    const data = setting?.value
      ? this.normalizeGalleryData(setting.value, fallbackGallery)
      : { gallery: fallbackGallery, mengenalParagraf1: "", mengenalParagraf2: "" }

    return {
      success: true,
      data: {
        ...data,
        defaultGallery: fallbackGallery,
      },
    }
  }

  async updateMyBiroGallery(accountId: string, input: UpdateBiroGalleryInput) {
    const biro = await this.resolveBiroForAccount(accountId)
    const fallbackGallery = await this.getDefaultPusatGallery()
    const normalized = this.normalizeGalleryData(input, fallbackGallery)

    // Simpan "" untuk slot yang sama dengan default Pusat agar tetap mengikuti perubahan terbaru Pusat
    const payloadToStore = {
      ...normalized,
      gallery: normalized.gallery.map((url, i) => (url === fallbackGallery[i] ? "" : url)),
    }

    await (this.prisma as any).siteSetting.upsert({
      where: { key: `galeri_biro:${biro.id}` },
      update: { value: payloadToStore },
      create: { key: `galeri_biro:${biro.id}`, value: payloadToStore },
    })

    return {
      success: true,
      message: "Konten Tentang Kami Biro berhasil disimpan",
      data: {
        ...normalized,
        defaultGallery: fallbackGallery,
      },
    }
  }

  async getPublicBiroGallery(slug: string) {
    const biro = await this.findBiroBySlugFlexible(slug, {
      select: { id: true, status: true },
    })

    if (!biro || biro.status === "INACTIVE" || biro.status === "SUSPENDED") {
      throw Object.assign(new Error("Biro tidak ditemukan atau tidak aktif"), { statusCode: 404 })
    }

    const [setting, fallbackGallery] = await Promise.all([
      (this.prisma as any).siteSetting.findUnique({
        where: { key: `galeri_biro:${biro.id}` },
      }),
      this.getDefaultPusatGallery(),
    ])

    return {
      success: true,
      data: setting?.value
        ? this.normalizeGalleryData(setting.value, fallbackGallery)
        : { gallery: fallbackGallery, mengenalParagraf1: "", mengenalParagraf2: "" },
    }
  }
}
