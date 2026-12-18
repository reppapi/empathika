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

function isBookingExpiredForSemester(
  booking: {
    createdAt?: Date | string | null
    riwayat_kesehatan?: unknown
    hasil_tes?: { tanggal_selesai?: Date | string | null } | null
  },
  cutoffDate: Date
): boolean {
  if (booking.hasil_tes?.tanggal_selesai) {
    return new Date(booking.hasil_tes.tanggal_selesai) < cutoffDate
  }

  const riwayat =
    booking.riwayat_kesehatan && typeof booking.riwayat_kesehatan === 'object'
      ? (booking.riwayat_kesehatan as Record<string, unknown>)
      : null

  if (riwayat?.tanggal_tes) {
    const tanggalTes = new Date(String(riwayat.tanggal_tes))
    if (!Number.isNaN(tanggalTes.getTime())) {
      return tanggalTes < cutoffDate
    }
  }

  if (booking.createdAt) {
    return new Date(booking.createdAt) < cutoffDate
  }

  return true
}

/**
 * Pembersihan otomatis data psikotes (baik BERBAYAR maupun GRATIS) per periode 6 bulanan (Jan–Jun & Jul–Des)
 * setelah masa tenggang 3 hari (1–3 Jan & 1–3 Jul).
 * Prioritas acuan tanggal: hasil_tes.tanggal_selesai -> riwayat_kesehatan.tanggal_tes -> createdAt.
 * Menghapus relasi hasilTes, jawabanPsikotes, dan bookingPsikotes.
 */
export async function purgeExpiredPsikotesData(
  prisma: PrismaClient,
  now: Date = new Date()
): Promise<{ deletedCount: number }> {
  try {
    if (
      typeof prisma?.bookingPsikotes?.findMany !== 'function' ||
      typeof prisma?.$transaction !== 'function'
    ) {
      return { deletedCount: 0 }
    }

    const cutoffDate = getSemesterPurgeCutoffWib(now)

    const candidateBookings = await prisma.bookingPsikotes.findMany({
      where: {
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
      select: {
        id: true,
        createdAt: true,
        riwayat_kesehatan: true,
        hasil_tes: { select: { tanggal_selesai: true } },
      },
    })

    const expiredBookings = candidateBookings.filter((b) =>
      isBookingExpiredForSemester(b, cutoffDate)
    )

    if (expiredBookings.length === 0) {
      return { deletedCount: 0 }
    }

    const bookingIds = expiredBookings.map((b) => b.id)

    return await prisma.$transaction(
      async (tx) => {
        await tx.hasilTes.deleteMany({ where: { id_booking: { in: bookingIds } } })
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

