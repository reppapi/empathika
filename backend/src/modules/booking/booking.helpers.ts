import type { Prisma, PrismaClient } from '@prisma/client'
import { normalizePhoneNumber } from '../../utils'

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * Memeriksa apakah string berformat UUID v1-v5 yang valid.
 */
export function isUuidString(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

type PrismaTx = Prisma.TransactionClient | PrismaClient

export interface ClientResolveInput {
  nama?: string
  no_telepon?: string
  usia?: number
  jenis_kelamin?: string
}

/**
 * Mencari atau membuat profil Client berdasarkan kombinasi nomor telepon dan nama,
 * serta memperbarui data biro/kontak/demografi jika ada perubahan.
 */
export async function resolveOrCreateClient(
  tx: PrismaTx,
  klien: ClientResolveInput,
  resolvedBiroId: string | null
) {
  const inputName = (klien.nama || '').trim()
  const rawPhone = (klien.no_telepon || '').trim()
  const standardizedPhone = normalizePhoneNumber(rawPhone) || rawPhone
  const digitsOnly = rawPhone.replace(/\D/g, '')

  const phoneConditions: Prisma.ClientWhereInput[] = rawPhone
    ? [
        { no_telepon: standardizedPhone },
        { no_telepon: rawPhone },
        ...(digitsOnly.length >= 8
          ? [
              { no_telepon: digitsOnly },
              { no_telepon: '0' + (standardizedPhone.startsWith('62') ? standardizedPhone.slice(2) : digitsOnly) },
            ]
          : []),
      ]
    : []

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
        usia: klien.usia,
        jenis_kelamin: klien.jenis_kelamin,
        id_biro: resolvedBiroId || null,
      },
    })
  } else {
    const updateData: Prisma.ClientUpdateInput = {}
    if (resolvedBiroId && !client.id_biro) {
      updateData.biro = { connect: { id: resolvedBiroId } }
    }
    if (standardizedPhone && client.no_telepon !== standardizedPhone) {
      updateData.no_telepon = standardizedPhone
    }
    if (klien.usia !== undefined && klien.usia !== null && klien.usia !== client.usia) {
      updateData.usia = klien.usia
    }
    if (klien.jenis_kelamin && klien.jenis_kelamin !== client.jenis_kelamin) {
      updateData.jenis_kelamin = klien.jenis_kelamin
    }
    // Jangan timpa nama klien yang sudah ada
    if (Object.keys(updateData).length > 0) {
      client = await tx.client
        .update({
          where: { id: client.id },
          data: updateData,
        })
        .catch(() => client)
    }
  }

  if (!client) {
    throw Object.assign(new Error('Gagal memproses data klien'), { statusCode: 400 })
  }

  return client
}

/**
 * Resolusi layanan untuk sesi yang dibuat langsung oleh Admin.
 */
export async function resolveLayananForAdminSesi(tx: PrismaTx, idOrName?: string) {
  let layanan: any = null
  if (isUuidString(idOrName)) {
    layanan = await tx.layanan.findUnique({ where: { id: idOrName } })
  } else if (idOrName) {
    layanan = await tx.layanan.findFirst({
      where: { nama: { contains: idOrName, mode: 'insensitive' } },
    })
  }
  if (!layanan) {
    layanan = (await tx.layanan.findFirst({ where: { aktif: true } })) || (await tx.layanan.findFirst())
  }
  return layanan
}

/**
 * Resolusi layanan untuk booking publik klien dengan pemisahan kategori ASESMEN vs KONSULTASI.
 */
export async function resolveLayananForClientBooking(
  tx: PrismaTx,
  params: {
    id_layanan?: string
    layanan?: string
    nama_layanan?: string
    isAsesmen: boolean
  }
) {
  let layanan: any = null
  if (isUuidString(params.id_layanan)) {
    layanan = await tx.layanan.findUnique({ where: { id: params.id_layanan } })
  }

  if (!layanan) {
    const reqName = (params.layanan || params.nama_layanan || '')
      .replace(/\s*\((weekday|weekend)\)/i, '')
      .trim()

    if (params.isAsesmen) {
      if (reqName) {
        layanan = await tx.layanan.findFirst({
          where: {
            kategori: 'ASESMEN',
            nama: { contains: reqName, mode: 'insensitive' },
          },
        })
      }
      if (!layanan) {
        layanan = await tx.layanan.findFirst({ where: { kategori: 'ASESMEN', aktif: true } })
      }
      if (!layanan) {
        layanan = await tx.layanan.findFirst({ where: { kategori: 'ASESMEN' } })
      }
      if (!layanan) {
        layanan = await tx.layanan.create({
          data: {
            nama: reqName || 'Asesmen Minat Bakat (Offline)',
            kategori: 'ASESMEN',
            deskripsi: 'Sesi asesmen psikologi tatap muka di klinik Empathika.',
            harga_weekday: 400000,
            harga_weekend: 500000,
            aktif: true,
          },
        })
      }
    } else {
      if (reqName && !reqName.toLowerCase().includes('semua layanan')) {
        layanan = await tx.layanan.findFirst({
          where: {
            kategori: 'KONSULTASI',
            nama: { contains: reqName, mode: 'insensitive' },
          },
        })
      }
      if (!layanan) {
        layanan = await tx.layanan.findFirst({ where: { kategori: 'KONSULTASI', aktif: true } })
      }
      if (!layanan) {
        layanan = await tx.layanan.findFirst({ where: { kategori: 'KONSULTASI' } })
      }
      if (!layanan) {
        layanan = (await tx.layanan.findFirst({ where: { aktif: true } })) || (await tx.layanan.findFirst())
      }
    }
  }

  return layanan
}

/**
 * Resolusi ID psikolog dari UUID psikolog, UUID account, nama, atau email.
 */
export async function resolvePsikologId(
  tx: PrismaTx,
  rawPsikologId?: string,
  checkAccountId = false
): Promise<string | undefined> {
  if (!rawPsikologId) return rawPsikologId

  if (!isUuidString(rawPsikologId)) {
    const psi = await tx.psikolog.findFirst({
      where: {
        OR: [
          { nama_gelar: { contains: rawPsikologId, mode: 'insensitive' } },
          { account: { nama: { contains: rawPsikologId, mode: 'insensitive' } } },
          { account: { email: { contains: rawPsikologId, mode: 'insensitive' } } },
        ],
      },
      select: { id: true },
    })
    return psi ? psi.id : rawPsikologId
  }

  if (checkAccountId) {
    const psiByAccount = await tx.psikolog.findUnique({
      where: { id_account: rawPsikologId },
      select: { id: true },
    })
    if (psiByAccount) return psiByAccount.id
  }

  return rawPsikologId
}
