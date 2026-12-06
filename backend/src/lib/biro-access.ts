import type { PrismaClient } from '@prisma/client'

/**
 * Mencari ID Biro milik akun login (mendukung relasi owned_biro, id_biro, biro, maupun id_account).
 */
export async function resolveBiroIdForAccount(
  prisma: PrismaClient,
  userId?: string
): Promise<string | undefined> {
  if (!userId) return undefined
  try {
    const account = await prisma.account.findUnique({
      where: { id: userId },
      select: {
        id: true,
        id_biro: true,
        biro: { select: { id: true } },
        owned_biro: { select: { id: true } },
      },
    })
    if (!account) {
      const directBiro = await prisma.biro.findUnique({
        where: { id: userId },
        select: { id: true },
      })
      return directBiro?.id
    }
    if (account.owned_biro && account.owned_biro.length > 0) {
      return account.owned_biro[0].id
    }
    if (account.id_biro) {
      return account.id_biro
    }
    if (account.biro?.id) {
      return account.biro.id
    }
    const biroFound = await prisma.biro.findFirst({
      where: {
        OR: [{ id_account: userId }, { id: userId }],
      },
      select: { id: true },
    })
    return biroFound?.id
  } catch {
    return undefined
  }
}

/**
 * Memastikan booking psikotes/asesmen online benar-benar milik Biro tertentu.
 */
export async function isBookingPsikotesOwnedByBiro(
  prisma: PrismaClient,
  bookingId: string,
  biroId?: string
): Promise<boolean> {
  if (!bookingId || !biroId) return false
  const found = await prisma.bookingPsikotes.findFirst({
    where: {
      id: bookingId,
      OR: [
        { client: { id_biro: biroId } },
        { transaksi: { id_biro_tenant: biroId } },
      ],
    },
    select: { id: true },
  })
  return Boolean(found)
}

/**
 * Memastikan file dokumen PDF privat di R2 memang terhubung ke booking milik Biro tertentu.
 */
export async function isDokumenKeyOwnedByBiro(
  prisma: PrismaClient,
  key: string,
  biroId?: string
): Promise<boolean> {
  if (!key || !biroId) return false
  const bookings = await prisma.bookingPsikotes.findMany({
    where: {
      OR: [
        { client: { id_biro: biroId } },
        { transaksi: { id_biro_tenant: biroId } },
      ],
    },
    select: { riwayat_kesehatan: true, hasil_tes: true },
  })

  return bookings.some((b) =>
    JSON.stringify({
      riwayat_kesehatan: b.riwayat_kesehatan,
      hasil_tes: b.hasil_tes,
    }).includes(key)
  )
}

