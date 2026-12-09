import type { PrismaClient } from '@prisma/client'

/**
 * Menghitung batas cutoff pembersihan per periode 6 bulanan (Semester 1: Jan–Jun, Semester 2: Jul–Des)
 * dengan masa tenggang 3 hari di awal Januari (1–3 Jan) dan awal Juli (1–3 Jul) WIB.
 */
export function getSemesterPurgeCutoffWib(now: Date = new Date()): Date {
  const wibMs = now.getTime() + 7 * 60 * 60 * 1000
  const wib = new Date(wibMs)
  const year = wib.getUTCFullYear()
  const month = wib.getUTCMonth() + 1 // 1..12
  const day = wib.getUTCDate() // 1..31

  if (month === 1) {
    // 1–3 Jan: masa tenggang Jul–Des tahun lalu (hapus hanya sebelum 1 Jul tahun lalu)
    if (day <= 3) {
      return new Date(`${year - 1}-07-01T00:00:00.000+07:00`)
    }
    // >= 4 Jan: hapus Jul–Des tahun lalu dan sebelumnya
    return new Date(`${year}-01-01T00:00:00.000+07:00`)
  }

  if (month >= 2 && month <= 6) {
    return new Date(`${year}-01-01T00:00:00.000+07:00`)
  }

  if (month === 7) {
    // 1–3 Jul: masa tenggang Jan–Jun tahun ini (hapus hanya sebelum 1 Jan tahun ini)
    if (day <= 3) {
      return new Date(`${year}-01-01T00:00:00.000+07:00`)
    }
    // >= 4 Jul: hapus Jan–Jun tahun ini dan sebelumnya
    return new Date(`${year}-07-01T00:00:00.000+07:00`)
  }

  // Agu–Des: hapus Jan–Jun tahun ini dan sebelumnya
  return new Date(`${year}-07-01T00:00:00.000+07:00`)
}

/**
 * Pembersihan otomatis data psikotes berbayar per periode 6 bulanan (Jan–Jun & Jul–Des)
 * setelah masa tenggang 3 hari (1–3 Jan & 1–3 Jul).
 * Menghapus relasi hasilTes, pesertaPsikotes, jawabanPsikotes, dan bookingPsikotes.
 */
export async function purgeExpiredPsikotesData(
  prisma: PrismaClient
): Promise<{ deletedCount: number }> {
  try {
    if (
      typeof prisma?.bookingPsikotes?.findMany !== 'function' ||
      typeof prisma?.$transaction !== 'function'
    ) {
      return { deletedCount: 0 }
    }

    const cutoffDate = getSemesterPurgeCutoffWib()

    const expiredBookings = await prisma.bookingPsikotes.findMany({
      where: {
        paket: { jenis_akses: 'BERBAYAR' },
        OR: [
          {
            hasil_tes: {
              tanggal_selesai: { lt: cutoffDate },
            },
          },
          {
            hasil_tes: null,
            createdAt: { lt: cutoffDate },
          },
        ],
      },
      select: { id: true },
    })

    if (expiredBookings.length === 0) {
      return { deletedCount: 0 }
    }

    const bookingIds = expiredBookings.map((b) => b.id)

    return await prisma.$transaction(
      async (tx) => {
        await tx.hasilTes.deleteMany({ where: { id_booking: { in: bookingIds } } })
        await tx.pesertaPsikotes.deleteMany({ where: { id_booking: { in: bookingIds } } })
        await tx.jawabanPsikotes.deleteMany({ where: { id_booking: { in: bookingIds } } })
        const res = await tx.bookingPsikotes.deleteMany({ where: { id: { in: bookingIds } } })
        return { deletedCount: res.count }
      },
      { maxWait: 10000, timeout: 25000 }
    )
  } catch (err) {
    console.error('[purgeExpiredPsikotesData] Gagal membersihkan data psikotes kedaluwarsa:', err)
    return { deletedCount: 0 }
  }
}

