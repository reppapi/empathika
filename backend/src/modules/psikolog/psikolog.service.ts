import type { FastifyInstance } from 'fastify'
import type { PrismaClient } from '@prisma/client'
import { PsikologRepository } from './psikolog.repository'
import { BookingService } from '../booking/booking.service'
import bcrypt from 'bcrypt'
import { buildActivationMeta, withActivationAccount, issueActivationToken } from '../../utils/activation'
import type {
  GetJadwalTersediaQuery,
  GetJadwalPsikologMeQuery,
  CreateJadwalSlotInput,
  CreateBulkJadwalSlotInput,
  CreatePsikologInput,
  UpdatePsikologInput,
  UpdatePsikologProfileInput,
  RegisterPsikologBaruInput,
} from './psikolog.schema'

// ── Konstanta kategori & status ───────────────────────────────────────────────
const KATEGORI = {
  PEER_KONSELOR: 'Peer Konselor',
  KONSELOR: 'Konselor',
  PSIKOLOG_KLINIS: 'Psikolog Klinis',
} as const

/** Tarif default per kategori (Rupiah) */
const DEFAULT_TARIF: Record<string, number> = {
  'peer-konselor': 50_000,
  konselor: 100_000,
}
const DEFAULT_TARIF_PSIKOLOG = 150_000

export class PsikologService {
  private repo: PsikologRepository
  private bookingService: BookingService
  private prisma: PrismaClient

  constructor(fastify: FastifyInstance) {
    this.repo = new PsikologRepository(fastify.prisma)
    this.bookingService = new BookingService(fastify)
    this.prisma = fastify.prisma as PrismaClient
  }

  async getAll(params?: { kategori?: string; search?: string; status?: string }) {
    const list = await this.repo.findAll(params)

    // Hitung total booking riil langsung dari tabel booking_konsultasi
    const countMap: Record<string, number> = {}
    try {
      const activeBookings = await this.prisma.bookingKonsultasi.findMany({
        where: { status: { not: 'CANCELLED' } },
        select: { jadwal: { select: { id_psikolog: true } } },
      })
      for (const b of activeBookings) {
        const psiId = b.jadwal?.id_psikolog
        if (psiId) {
          countMap[psiId] = (countMap[psiId] || 0) + 1
        }
      }
    } catch (err) {
      console.error('[PsikologService.getAll] Gagal hitung booking:', err)
    }

    return list.map((item: ReturnType<typeof this.withPsikologActivation> extends Promise<infer T> ? T : any) =>
      this.withPsikologActivation({
        ...item,
        jumlah_sesi: countMap[item.id] || 0,
      })
    )
  }

  async getById(id: string) {
    const item = await this.repo.findById(id)
    if (!item) throw new Error('Psikolog tidak ditemukan')

    let bookedCount = 0
    try {
      bookedCount = await this.prisma.bookingKonsultasi.count({
        where: {
          jadwal: { id_psikolog: item.id },
          status: { not: 'CANCELLED' },
        },
      })
    } catch (err) {
      console.error('[PsikologService.getById] Gagal hitung booking:', err)
    }

    return this.withPsikologActivation({
      ...item,
      jumlah_sesi: bookedCount,
    })
  }

  /** Field aktivasi di root + account, agar FE tidak bergantung pada nested-only. */
  private withPsikologActivation(item: Record<string, unknown>) {
    const account = withActivationAccount(item.account as Record<string, unknown>)
    const meta = buildActivationMeta(item.account as Record<string, unknown>)
    return {
      ...item,
      ...meta,
      accountId: (account as Record<string, unknown> | null)?.id ?? item.id_account ?? null,
      account,
    }
  }

  /**
   * Mengambil slot ketersediaan untuk Client (Tamu) - Didelegasikan ke Modul Booking
   */
  async getJadwalTersedia(query: GetJadwalTersediaQuery) {
    return this.bookingService.getJadwalTersedia(query)
  }

  /**
   * Mengambil jadwal mingguan / agenda milik Psikolog yang sedang login - Didelegasikan ke Modul Booking
   */
  async getJadwalSaya(accountId?: string, query?: GetJadwalPsikologMeQuery) {
    return this.bookingService.getJadwalSaya(accountId, query)
  }

  /**
   * Menambahkan slot ketersediaan baru - Didelegasikan ke Modul Booking
   */
  async createJadwalSlot(input: CreateJadwalSlotInput, accountId?: string) {
    return this.bookingService.createPsikologJadwalSlot(input, accountId)
  }

  /**
   * Menambahkan banyak slot ketersediaan sekaligus - Didelegasikan ke Modul Booking
   */
  async createBulkJadwalSlots(input: CreateBulkJadwalSlotInput, accountId?: string) {
    return this.bookingService.createBulkPsikologJadwalSlots(input, accountId)
  }

  /**
   * Menghapus slot ketersediaan yang belum dibooking - Didelegasikan ke Modul Booking
   */
  async deleteJadwalSlot(slotId: string, accountId?: string) {
    return this.bookingService.deleteJadwalSlot(slotId, accountId)
  }

  async create(data: CreatePsikologInput) {
    return this.repo.create(data as any)
  }

  async update(id: string, data: UpdatePsikologInput) {
    let targetId = id
    try {
      const found = await this.repo.findById(id)
      if (found) targetId = found.id
    } catch {}

    const rawVal = (data as any).is_reviewer_psikotes ?? (data as any).isReviewerPsikotes
    if (rawVal !== undefined) {
      const val = Boolean(rawVal)
      try {
        await this.prisma.$executeRawUnsafe(
          `UPDATE "psikologs" SET "is_reviewer_psikotes" = $1 WHERE "id" = $2 OR "id_account" = $2`,
          val,
          targetId
        )
      } catch (e) {
        console.warn('Direct SQL update for is_reviewer_psikotes failed:', e)
      }
    }
    return this.repo.update(targetId, data as any)
  }

  async delete(id: string) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    let psikolog = null
    if (isUuid) {
      psikolog = await this.prisma.psikolog.findFirst({
        where: {
          OR: [{ id }, { id_account: id }],
        },
      })
    }

    if (!psikolog) {
      psikolog = await this.prisma.psikolog.findFirst({
        where: {
          OR: [
            { nama_gelar: { equals: id, mode: 'insensitive' } },
            { account: { email: { equals: id, mode: 'insensitive' } } },
          ],
        },
      })
    }

    if (!psikolog) {
      return { success: true, message: 'Data tidak ditemukan atau sudah terhapus' }
    }

    // 1. Cek apakah psikolog ini memiliki data booking konsultasi dari klien
    const existingBooking = await this.prisma.bookingKonsultasi.findFirst({
      where: {
        jadwal: {
          id_psikolog: psikolog.id,
        },
      },
      include: {
        client: true,
      },
    })

    if (existingBooking) {
      const clientName = existingBooking.client?.nama
        ? `klien "${existingBooking.client.nama}"`
        : 'klien'
      throw new Error(
        `Psikolog ${psikolog.nama_gelar} tidak dapat dihapus karena sudah memiliki riwayat booking konsultasi dari ${clientName}. Anda dapat mengubah status hak aksesnya menjadi NONAKTIF.`
      )
    }

    // 2. Jika tidak ada booking dari klien, bersihkan slot jadwal ketersediaan kosong yang belum dibooking
    await this.prisma.jadwalSlot
      .deleteMany({
        where: { id_psikolog: psikolog.id },
      })
      .catch(() => { })

    // 3. Hapus data profil psikolog
    const accountId = psikolog.id_account
    await this.prisma.psikolog.delete({
      where: { id: psikolog.id },
    })

    // 4. Hapus juga akun login terkait
    if (accountId) {
      await this.prisma.account
        .delete({
          where: { id: accountId },
        })
        .catch(() => { })
    }

    return { success: true, message: 'Psikolog berhasil dihapus dari database' }
  }

  /**
   * Mengambil profil psikolog yang sedang login
   */
  async getMyProfile(accountId?: string) {
    if (!accountId) {
      throw new Error('ID akun tidak valid atau sesi login telah berakhir')
    }

    const psikolog = await this.prisma.psikolog.findFirst({
      where: {
        OR: [
          { id_account: accountId },
          { id: accountId },
        ],
      },
      include: {
        spesialisasi: true,
        account: {
          select: {
            id: true,
            nama: true,
            email: true,
            no_telepon: true,
            foto: true,
            bio: true,
            role: true,
          },
        },
      },
    })

    if (!psikolog) {
      throw new Error('Data profil tenaga ahli tidak ditemukan')
    }

    let bookedCount = 0
    try {
      bookedCount = await this.prisma.bookingKonsultasi.count({
        where: {
          jadwal: { id_psikolog: psikolog.id },
          status: { not: 'CANCELLED' },
        },
      })
    } catch (err) {
      console.error('[PsikologService.getMyProfile] Gagal hitung booking:', err)
    }

    return {
      ...psikolog,
      jumlah_sesi: bookedCount,
    }
  }

  /**
   * Mengupdate profil psikolog yang sedang login
   */
  async updateMyProfile(accountId: string | undefined, body: UpdatePsikologProfileInput) {
    const emailClean = body.email?.trim()
    let psikolog = accountId
      ? await this.prisma.psikolog.findFirst({
        where: {
          OR: [
            { id_account: accountId },
            { id: accountId },
            ...(emailClean ? [{ account: { email: { equals: emailClean, mode: 'insensitive' as const } } }] : []),
          ],
        },
      })
      : null

    if (!psikolog && emailClean) {
      psikolog = await this.prisma.psikolog.findFirst({
        where: {
          account: { email: { equals: emailClean, mode: 'insensitive' } },
        },
      })
    }

    if (!psikolog) {
      throw new Error('Data profil tenaga ahli tidak ditemukan')
    }

    const finalNama = body.nama ?? body.nama_gelar
    const finalPhone = body.no_telepon ?? body.noTelepon
    const finalNoStr = body.no_str ?? body.noStr
    const finalNoSipp = body.no_sipp ?? body.noSipp
    const finalNoSilp = body.no_silp ?? body.noSilp
    const finalPendidikan = body.pendidikan ?? body.pendidikanText

    const accountUpdateData: Record<string, any> = {}
    if (finalNama !== undefined) accountUpdateData.nama = finalNama
    if (emailClean) accountUpdateData.email = emailClean
    if (body.password?.trim()) {
      accountUpdateData.password = await bcrypt.hash(body.password.trim(), 10)
    }
    if (finalPhone !== undefined) accountUpdateData.no_telepon = finalPhone
    if (body.foto !== undefined) accountUpdateData.foto = body.foto
    if (body.bio !== undefined) accountUpdateData.bio = body.bio

    if (Object.keys(accountUpdateData).length > 0) {
      await this.prisma.account.update({
        where: { id: psikolog.id_account },
        data: accountUpdateData,
      })
    }

    // Tangani spesialisasi jika dikirim
    let spesialisasiId = psikolog.id_spesialisasi
    if (body.spesialisasi && body.spesialisasi.trim()) {
      const specNama = body.spesialisasi.trim()
      let spec = await this.prisma.spesialisasi.findFirst({
        where: { nama: { equals: specNama, mode: 'insensitive' } },
      })
      if (!spec) {
        spec = await this.prisma.spesialisasi.create({
          data: { nama: specNama },
        })
      }
      spesialisasiId = spec.id
    }

    let keahlianStr: string | null | undefined = undefined
    if (body.keahlian !== undefined) {
      keahlianStr = Array.isArray(body.keahlian) ? body.keahlian.join(', ') : (body.keahlian || null)
    }

    let profilLengkapStr: string | null | undefined = undefined
    if (body.profil_lengkap !== undefined) {
      profilLengkapStr = Array.isArray(body.profil_lengkap)
        ? body.profil_lengkap.join('\n\n')
        : (body.profil_lengkap || null)
    }

    const psikologUpdateData: Record<string, any> = {}
    if (finalNama !== undefined) psikologUpdateData.nama_gelar = finalNama
    if (body.foto !== undefined) psikologUpdateData.foto = body.foto
    if (body.bio !== undefined) psikologUpdateData.bio = body.bio
    if (body.quote !== undefined) psikologUpdateData.quote = body.quote
    if (body.instagram !== undefined) psikologUpdateData.instagram = body.instagram
    if (body.kategori !== undefined) {
      const kat = (body.kategori || '').toLowerCase()
      psikologUpdateData.kategori = kat.includes('peer')
        ? 'Peer Konselor'
        : kat.includes('konselor')
          ? 'Konselor'
          : 'Psikolog Klinis'
    }

    const currentKategori = (psikologUpdateData.kategori || psikolog.kategori || '').toLowerCase()
    const isProfesiPsikolog = !currentKategori.includes('peer') && !currentKategori.includes('konselor')

    if (finalNoStr !== undefined) psikologUpdateData.no_str = isProfesiPsikolog ? (finalNoStr || null) : null
    else if (!isProfesiPsikolog) psikologUpdateData.no_str = null

    if (finalNoSipp !== undefined) psikologUpdateData.no_sipp = isProfesiPsikolog ? (finalNoSipp || null) : null
    else if (!isProfesiPsikolog) psikologUpdateData.no_sipp = null

    if (finalNoSilp !== undefined) psikologUpdateData.no_silp = isProfesiPsikolog ? (finalNoSilp || null) : null
    else if (!isProfesiPsikolog) psikologUpdateData.no_silp = null

    if (spesialisasiId !== psikolog.id_spesialisasi) psikologUpdateData.id_spesialisasi = spesialisasiId
    if (keahlianStr !== undefined) psikologUpdateData.keahlian = keahlianStr
    if (finalPendidikan !== undefined) psikologUpdateData.pendidikan = finalPendidikan
    if (body.pengalaman_tahun !== undefined)
      psikologUpdateData.pengalaman_tahun = body.pengalaman_tahun
    if (body.jenis_kelamin !== undefined) psikologUpdateData.jenis_kelamin = body.jenis_kelamin
    if (body.video_intro_url !== undefined)
      psikologUpdateData.video_intro_url = body.video_intro_url
    if (body.video_thumbnail !== undefined)
      psikologUpdateData.video_thumbnail = body.video_thumbnail
    if (body.video_duration !== undefined)
      psikologUpdateData.video_duration = body.video_duration
    if (profilLengkapStr !== undefined) psikologUpdateData.profil_lengkap = profilLengkapStr
    if (body.tarif_per_jam !== undefined) psikologUpdateData.tarif_per_jam = body.tarif_per_jam
    const reviewerFlag = body.is_reviewer_psikotes !== undefined ? body.is_reviewer_psikotes : body.isReviewerPsikotes
    if (reviewerFlag !== undefined && reviewerFlag !== null) {
      psikologUpdateData.is_reviewer_psikotes = Boolean(reviewerFlag)
    }

    const updated = await this.prisma.psikolog.update({
      where: { id: psikolog.id },
      data: psikologUpdateData,
      include: {
        spesialisasi: true,
        account: {
          select: {
            id: true,
            nama: true,
            email: true,
            no_telepon: true,
            foto: true,
            bio: true,
            role: true,
          },
        },
      },
    })

    return updated
  }

  /**
   * Menambahkan atau memperbarui tenaga ahli baru dari dashboard admin
   */
  async registerPsikologBaru(body: RegisterPsikologBaruInput) {
    // Cari atau buat Spesialisasi
    const spesialisasiNama =
      typeof body.spesialisasi === 'object' && (body.spesialisasi as unknown as { nama: string })?.nama
        ? (body.spesialisasi as unknown as { nama: string }).nama
        : typeof body.spesialisasi === 'string' && body.spesialisasi.trim()
          ? body.spesialisasi.trim()
          : 'Psikologi Umum'
    let spesialisasi = await this.prisma.spesialisasi.findFirst({
      where: { nama: { equals: spesialisasiNama, mode: 'insensitive' } },
    })
    if (!spesialisasi) {
      spesialisasi = await this.prisma.spesialisasi.create({
        data: { nama: spesialisasiNama },
      })
    }

    // Format kategori & keahlian
    const kat = (body.kategori || '').toLowerCase()
    const kategoriFormatted = kat.includes('peer')
      ? KATEGORI.PEER_KONSELOR
      : kat.includes('konselor')
        ? KATEGORI.KONSELOR
        : KATEGORI.PSIKOLOG_KLINIS

    const isPsikologKlinis = kategoriFormatted === KATEGORI.PSIKOLOG_KLINIS
    const finalNoStr = isPsikologKlinis ? (body.noStr || null) : null
    const finalNoSipp = isPsikologKlinis ? (body.noSipp || null) : null
    const finalNoSilp = isPsikologKlinis ? (body.noSilp || null) : null

    const keahlianStr =
      Array.isArray(body.keahlian) && body.keahlian.length > 0
        ? body.keahlian.join(', ')
        : typeof body.keahlian === 'string' && body.keahlian.trim()
          ? body.keahlian.trim()
          : null

    const tarif =
      body.tarif_per_jam ||
      DEFAULT_TARIF[kat.includes('peer') ? 'peer-konselor' : kat.includes('konselor') ? 'konselor' : ''] ||
      DEFAULT_TARIF_PSIKOLOG

    const pengalamanTahun = body.pengalaman_tahun || body.experienceYears || null
    const jenisKelamin = body.jenis_kelamin || body.jenisKelamin || null
    const videoIntroUrl = body.video_intro_url || body.videoIntroUrl || null
    const videoThumbnail = body.video_thumbnail || body.videoThumbnail || null
    const videoDuration = body.video_duration || body.videoDuration || null
    const rawProfil = body.profil_lengkap ?? body.profilLengkap
    const profilLengkap = Array.isArray(rawProfil)
      ? rawProfil.join('\n\n')
      : (rawProfil || null)

    // Cek apakah ada data psikolog yang diedit berdasarkan body.id
    const isUuid =
      typeof body.id === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)
    let existingPsikolog: any = null
    if (isUuid && body.id) {
      existingPsikolog = await this.prisma.psikolog.findFirst({
        where: {
          OR: [{ id: body.id }, { id_account: body.id }],
        },
        include: { account: true },
      })
    }

    if (!existingPsikolog && body.email) {
      existingPsikolog = await this.prisma.psikolog.findFirst({
        where: {
          account: { email: { equals: body.email.trim(), mode: 'insensitive' } },
        },
        include: { account: true },
      })
    }

    let account = null
    let psikolog = null

    if (existingPsikolog) {
      // MODE EDIT: Pastikan nama tidak bertabrakan dengan psikolog lain
      const namaClean = (body.nama || '').trim()
      if (namaClean) {
        const duplicateOther = await this.prisma.psikolog.findFirst({
          where: {
            id: { not: existingPsikolog.id },
            nama_gelar: { equals: namaClean, mode: 'insensitive' },
          },
        })
        if (duplicateOther) {
          throw new Error(`Nama "${namaClean}" sudah digunakan oleh tenaga ahli lain.`)
        }
      }

      // Update akun dan profil psikolog yang sudah ada
      account = await this.prisma.account.update({
        where: { id: existingPsikolog.id_account },
        data: {
          nama: body.nama,
          email: body.email || existingPsikolog.account?.email,
          no_telepon: body.noTelepon || existingPsikolog.account?.no_telepon,
          foto: body.foto || existingPsikolog.account?.foto,
          bio: body.bio || existingPsikolog.account?.bio,
          role: 'PSIKOLOG',
        },
      })

      psikolog = await this.prisma.psikolog.update({
        where: { id: existingPsikolog.id },
        data: {
          id_spesialisasi: spesialisasi.id,
          kategori: kategoriFormatted,
          nama_gelar: body.nama,
          no_str: finalNoStr,
          no_sipp: finalNoSipp,
          no_silp: finalNoSilp,
          pendidikan: body.pendidikanText || body.pendidikan || null,
          pengalaman_tahun: pengalamanTahun,
          quote: body.quote || null,
          instagram: body.instagram || null,
          keahlian: keahlianStr,
          jenis_kelamin: jenisKelamin,
          foto: body.foto || null,
          bio: body.bio || null,
          video_intro_url: videoIntroUrl,
          video_thumbnail: videoThumbnail,
          video_duration: videoDuration,
          profil_lengkap: profilLengkap,
          status: body.statusAkses === 'NONAKTIF' ? 'INACTIVE' : 'ACTIVE',
          ...(body.is_reviewer_psikotes !== undefined || body.isReviewerPsikotes !== undefined
            ? { is_reviewer_psikotes: Boolean(body.is_reviewer_psikotes ?? body.isReviewerPsikotes) }
            : {}),
          bank_code: body.bank_code ?? body.bankCode ?? undefined,
          nomor_rekening: body.nomor_rekening ?? body.nomorRekening ?? undefined,
          nama_pemilik_rek: body.nama_pemilik_rek ?? body.namaPemilikRekening ?? undefined,
          tarif_per_jam: tarif,
        },
        include: {
          spesialisasi: true,
          account: true,
        },
      })
    } else {
      // MODE CREATE: Validasi duplikasi nama dan email
      const namaClean = (body.nama || '').trim()
      if (namaClean) {
        const duplicateName = await this.prisma.psikolog.findFirst({
          where: {
            nama_gelar: { equals: namaClean, mode: 'insensitive' },
          },
        })
        if (duplicateName) {
          throw new Error(`Tenaga ahli dengan nama "${namaClean}" sudah terdaftar di sistem. Mohon gunakan nama pembeda atau periksa daftar tenaga ahli.`)
        }
      }

      const emailClean = (body.email || '').trim().toLowerCase()
      account = await this.prisma.account.findUnique({
        where: { email: emailClean },
      })
      if (account) {
        throw new Error(`Email "${emailClean}" sudah digunakan oleh akun lain. Silakan gunakan email lain.`)
      }

      const { token: activationToken, expiresAt: activationExpiry } = issueActivationToken()
      account = await this.prisma.account.create({
        data: {
          nama: body.nama,
          email: emailClean,
          password: null,
          role: 'PSIKOLOG',
          no_telepon: body.noTelepon || null,
          foto: body.foto || null,
          bio: body.bio || null,
          aktif: false,
          token_aktivasi: activationToken,
          token_aktivasi_exp: activationExpiry,
        },
      })

      psikolog = await this.prisma.psikolog.findUnique({
        where: { id_account: account.id },
      })

      if (psikolog) {
        psikolog = await this.prisma.psikolog.update({
          where: { id: psikolog.id },
          data: {
            id_spesialisasi: spesialisasi.id,
            kategori: kategoriFormatted,
            nama_gelar: body.nama,
            no_str: finalNoStr,
            no_sipp: finalNoSipp,
            no_silp: finalNoSilp,
            pendidikan: body.pendidikanText || body.pendidikan || null,
            pengalaman_tahun: pengalamanTahun,
            quote: body.quote || null,
            instagram: body.instagram || null,
            keahlian: keahlianStr,
            jenis_kelamin: jenisKelamin,
            foto: body.foto || null,
            bio: body.bio || null,
            video_intro_url: videoIntroUrl,
            video_thumbnail: videoThumbnail,
            video_duration: videoDuration,
            profil_lengkap: profilLengkap,
            status: body.statusAkses === 'NONAKTIF' ? 'INACTIVE' : 'ACTIVE',
            ...(body.is_reviewer_psikotes !== undefined || body.isReviewerPsikotes !== undefined
              ? { is_reviewer_psikotes: Boolean(body.is_reviewer_psikotes ?? body.isReviewerPsikotes) }
              : {}),
            bank_code: body.bank_code ?? body.bankCode ?? undefined,
          nomor_rekening: body.nomor_rekening ?? body.nomorRekening ?? undefined,
          nama_pemilik_rek: body.nama_pemilik_rek ?? body.namaPemilikRekening ?? undefined,
            tarif_per_jam: tarif,
          },
          include: {
            spesialisasi: true,
            account: true,
          },
        })
      } else {
        psikolog = await this.prisma.psikolog.create({
          data: {
            id_account: account.id,
            id_spesialisasi: spesialisasi.id,
            kategori: kategoriFormatted,
            nama_gelar: body.nama,
            no_str: finalNoStr,
            no_sipp: finalNoSipp,
            no_silp: finalNoSilp,
            pendidikan: body.pendidikanText || body.pendidikan || null,
            pengalaman_tahun: pengalamanTahun,
            quote: body.quote || null,
            instagram: body.instagram || null,
            keahlian: keahlianStr,
            jenis_kelamin: jenisKelamin,
            foto: body.foto || null,
            bio: body.bio || null,
            video_intro_url: videoIntroUrl,
            video_thumbnail: videoThumbnail,
            video_duration: videoDuration,
            profil_lengkap: profilLengkap,
            status: body.statusAkses === 'NONAKTIF' ? 'INACTIVE' : 'ACTIVE',
            ...(body.is_reviewer_psikotes !== undefined || body.isReviewerPsikotes !== undefined
              ? { is_reviewer_psikotes: Boolean(body.is_reviewer_psikotes ?? body.isReviewerPsikotes) }
              : {}),
            bank_code: body.bank_code ?? body.bankCode ?? undefined,
          nomor_rekening: body.nomor_rekening ?? body.nomorRekening ?? undefined,
          nama_pemilik_rek: body.nama_pemilik_rek ?? body.namaPemilikRekening ?? undefined,
            tarif_per_jam: tarif,
          },
          include: {
            spesialisasi: true,
            account: true,
          },
        })
      }
    }

    return {
      ...psikolog,
      account: withActivationAccount(psikolog.account),
    }
  }
}
