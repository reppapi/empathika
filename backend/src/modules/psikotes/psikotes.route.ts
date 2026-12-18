/** Definisi routing HTTP Fastify untuk endpoint publik dan admin modul psikotes. */
import type { FastifyInstance } from 'fastify'
import { PsikotesController } from './psikotes.controller'
import { adminGuard, adminOrBiroGuard } from '../../middlewares/admin-guard'
import { psikologGuard } from '../../middlewares/psikolog-guard'
import { createRateLimiter } from '../../middlewares/rate-limit'
import {
  createPsikotesSchema,
  updatePsikotesSchema,
  psikotesQuerySchema,
  submitPsikotesSchema,
  pesertaQuerySchema,
  rekapGratisQuerySchema,
  createBookingPsikotesSchema,
  reviewPsikotesQuerySchema,
  submitReviewPsikotesSchema,
  assignPsikologSchema,
} from './psikotes.schema'

export default async function psikotesRoutes(fastify: FastifyInstance) {
  const controller = new PsikotesController(fastify)

  // Rate limiter untuk proteksi submit jawaban dari serangan brute-force / bot spam (maks 10 submit / menit per IP)
  const submitLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    message: 'Terlalu banyak pengiriman jawaban tes dalam waktu singkat. Silakan tunggu 1 menit sebelum mencoba kembali.',
  })

  // Rate limiter untuk mencegah spam pembuatan transaksi/booking psikotes (maks 10 / menit per IP)
  const bookingLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    message: 'Terlalu banyak permintaan pemesanan dalam waktu singkat. Silakan tunggu 1 menit.',
  })

  // Rate limiter untuk mencegah enumerasi endpoint laporan hasil booking (maks 30 / menit per IP)
  const hasilLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    message: 'Terlalu banyak permintaan akses laporan hasil. Silakan tunggu 1 menit.',
  })

  // 1. Publik / Admin: Ambil daftar paket psikotes
  // Jika tanpa parameter status, default hanya mengembalikan yang PUBLISHED
  fastify.get('/', {
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan daftar paket psikotes (Publik melihat PUBLISHED, Admin bisa request status=ALL atau DRAFT)',
      querystring: psikotesQuerySchema,
    },
    handler: controller.getAll,
  })

  // 1b. Admin & Biro: Ambil daftar peserta psikotes & statistik summary
  fastify.get('/peserta', {
    preHandler: [adminOrBiroGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan daftar peserta psikotes dan summary statistik pengerjaan',
      security: [{ bearerAuth: [] }],
      querystring: pesertaQuerySchema,
    },
    handler: controller.getPeserta,
  })

  // 1b-2. Admin & Biro: Ambil rekapan & analitik psikotes gratis
  fastify.get('/rekap-gratis', {
    preHandler: [adminOrBiroGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan rekapan dan analitik pengerjaan psikotes gratis',
      security: [{ bearerAuth: [] }],
      querystring: rekapGratisQuerySchema,
    },
    handler: controller.getRekapGratis,
  })

  // 1b-3. Admin & Biro: Ambil rekapan & analitik psikotes premium
  fastify.get('/rekap-premium', {
    preHandler: [adminOrBiroGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan rekapan dan analitik pengerjaan psikotes premium',
      security: [{ bearerAuth: [] }],
      querystring: rekapGratisQuerySchema,
    },
    handler: controller.getRekapPremium,
  })

  // 1c. Admin: Pembersihan data pengerjaan tamu anonim lama (Retention Maintenance)
  fastify.delete('/cleanup-anonim', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Membersihkan data pengerjaan psikotes tamu anonim yang lebih dari N hari (Admin)',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.cleanupAnonymousGuests,
  })

  // 2. Publik / Admin: Ambil detail paket psikotes beserta soal dan interpretasinya
  fastify.get('/:id', {
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan detail paket psikotes beserta soal & pilihan jawaban',
    },
    handler: controller.getById,
  })

  // 3. Admin: Buat paket psikotes baru (Publikasikan / Simpan Draf ke Database)
  fastify.post('/', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Menyimpan paket psikotes baru ke database (Admin)',
      security: [{ bearerAuth: [] }],
      body: createPsikotesSchema,
    },
    handler: controller.create,
  })

  // 4. Admin: Perbarui paket psikotes di database
  fastify.put('/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Memperbarui paket psikotes di database (Admin)',
      security: [{ bearerAuth: [] }],
      body: updatePsikotesSchema,
    },
    handler: controller.update,
  })

  // 4b. Admin: Perbarui daftar interpretasi paket psikotes
  fastify.patch('/:id/interpretasi', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Memperbarui daftar interpretasi paket psikotes (Admin)',
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: any, reply: any) => {
      const items = Array.isArray(request.body?.items) ? request.body.items : []
      await fastify.prisma.$transaction(
        items
          .filter((item: any) => item?.id)
          .map((item: any) =>
            fastify.prisma.interpretasiPsikotes.update({
              where: { id: String(item.id) },
              data: {
                min_skor: Number(item.min_skor),
                max_skor: Number(item.max_skor),
                judul: item.judul ?? null,
                grade: item.grade ?? '',
                deskripsi: item.deskripsi ?? '',
              },
            })
          )
      )
      return reply.code(200).send({
        success: true,
        message: 'Interpretasi paket psikotes berhasil diperbarui.',
      })
    },
  })

  // 5. Admin: Hapus paket psikotes
  fastify.delete('/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Menghapus paket psikotes dari database (Admin)',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.remove,
  })

  // 5b. Publik: Booking & Pembayaran Paket Psikotes Berbayar (dengan Rate Limiting)
  fastify.post('/booking', {
    preHandler: [bookingLimiter],
    schema: {
      tags: ['Psikotes'],
      summary: 'Mencatat pembelian paket psikotes berbayar ke tabel booking_psikotes dan transaksis',
      body: createBookingPsikotesSchema,
    },
    handler: controller.createBooking,
  })

  // 5c. Publik: Ambil Laporan Hasil Asesmen Resmi Berdasarkan Booking ID (Anti-Tampering + Token untuk Berbayar)
  fastify.get('/booking/:bookingId/hasil', {
    preHandler: [hasilLimiter],
    schema: {
      tags: ['Psikotes'],
      summary: 'Mendapatkan laporan hasil asesmen resmi terverifikasi murni dari database berdasarkan booking ID',
    },
    handler: controller.getHasilByBooking,
  })

  // 6. Publik: Submit jawaban psikotes (dengan Rate Limiting)
  fastify.post('/:id/submit', {
    preHandler: [submitLimiter],
    schema: {
      tags: ['Psikotes'],
      summary: 'Kirimkan jawaban psikotes untuk disimpan ke database dan hitung hasil interpretasi',
      body: submitPsikotesSchema,
    },
    handler: controller.submit,
  })

  // 7. Psikolog & Admin: Ambil daftar antrean pengerjaan asesmen yang perlu review klinis
  fastify.get('/review-list', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikotes - Review Psikolog'],
      summary: 'Mendapatkan daftar antrean asesmen psikotes yang memerlukan review klinis psikolog',
      security: [{ bearerAuth: [] }],
      querystring: reviewPsikotesQuerySchema,
    },
    handler: controller.getReviewList,
  })

  // 8. Psikolog & Admin: Verifikasi telaah klinis psikolog dan terbitkan laporan resmi
  fastify.post('/booking/:bookingId/review', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikotes - Review Psikolog'],
      summary: 'Menyimpan telaah klinis, dinamika kepribadian, dan rekomendasi psikolog untuk laporan resmi',
      security: [{ bearerAuth: [] }],
      body: submitReviewPsikotesSchema,
    },
    handler: controller.submitReview,
  })

  // 9. Admin & Psikolog: Lepas penugasan tiket asesmen
  fastify.post('/booking/:bookingId/release', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikotes - Review Psikolog'],
      summary: 'Mengembalikan tiket asesmen kembali ke Kolam Bersama agar dapat ditelaah rekan psikolog lain',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.releaseReviewTicket,
  })

  // 10b. Admin: Menugaskan tiket asesmen psikotes ke psikolog pemeriksa tertentu
  fastify.post('/booking/:bookingId/assign', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes - Review Psikolog'],
      summary: 'Admin menugaskan peserta psikotes ke psikolog pemeriksa sesuai spesialisasi',
      security: [{ bearerAuth: [] }],
      body: assignPsikologSchema,
    },
    handler: controller.assignPsikolog,
  })

  // 11. Admin: Hapus data peserta / booking psikotes beserta transaksi terkait
  fastify.delete('/booking/:bookingId', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Menghapus data peserta psikotes beserta transaksi terkait (Admin)',
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: any, reply: any) => {
      const bookingId = String(request.params.bookingId)
      const booking = await fastify.prisma.bookingPsikotes.findUnique({
        where: { id: bookingId },
        select: { id: true, id_transaksi: true },
      })
      if (!booking) {
        return reply.code(404).send({ success: false, message: 'Data peserta tidak ditemukan.' })
      }
      await fastify.prisma.$transaction(async (tx) => {
        await tx.hasilTes.deleteMany({ where: { id_booking: bookingId } })
        await tx.jawabanPsikotes.deleteMany({ where: { id_booking: bookingId } })
        await tx.bookingPsikotes.delete({ where: { id: bookingId } })
        if (booking.id_transaksi) {
          await tx.invoice.deleteMany({ where: { id_transaksi: booking.id_transaksi } })
          await tx.transaksi.deleteMany({ where: { id: booking.id_transaksi } })
        }
      })
      return reply.code(200).send({
        success: true,
        message: 'Data peserta dan transaksi terkait berhasil dihapus.',
      })
    },
  })

  // 13. Admin: Perbarui data peserta / booking psikotes beserta transaksi terkait
  fastify.patch('/booking/:bookingId', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikotes'],
      summary: 'Memperbarui data peserta psikotes beserta transaksi terkait (Admin)',
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: any, reply: any) => {
      const bookingId = String(request.params.bookingId)
      const body = (request.body || {}) as Record<string, any>
      const booking = await fastify.prisma.bookingPsikotes.findUnique({
        where: { id: bookingId },
        select: { id: true, id_client: true, id_transaksi: true, riwayat_kesehatan: true },
      })
      if (!booking) {
        return reply.code(404).send({ success: false, message: 'Data peserta tidak ditemukan.' })
      }

      const ALLOWED_STATUS_PENGERJAAN = new Set([
        'BELUM_MULAI',
        'MENUNGGU_REVIEW',
        'SEDANG_DIREVIEW',
        'SELESAI',
      ])
      let validStatusPengerjaan:
        | 'BELUM_MULAI'
        | 'MENUNGGU_REVIEW'
        | 'SEDANG_DIREVIEW'
        | 'SELESAI'
        | undefined
      if (body.status_pengerjaan !== undefined) {
        const rawStatus = String(body.status_pengerjaan)
        if (!ALLOWED_STATUS_PENGERJAAN.has(rawStatus)) {
          return reply.code(400).send({
            success: false,
            message: 'Status pengerjaan harus BELUM_MULAI, SEDANG_DIREVIEW, atau SELESAI.',
          })
        }
        validStatusPengerjaan = rawStatus as
          | 'BELUM_MULAI'
          | 'MENUNGGU_REVIEW'
          | 'SEDANG_DIREVIEW'
          | 'SELESAI'
      }

      let validIdBiro: string | null | undefined = undefined
      if (body.id_biro !== undefined) {
        if (!body.id_biro) {
          validIdBiro = null
        } else {
          const biroExists = await fastify.prisma.biro.findUnique({
            where: { id: String(body.id_biro) },
            select: { id: true },
          })
          validIdBiro = biroExists ? String(body.id_biro) : null
        }
      }

      await fastify.prisma.$transaction(async (tx) => {
        if (booking.id_client) {
          await tx.client.update({
            where: { id: booking.id_client },
            data: {
              ...(body.nama ? { nama: String(body.nama).trim() } : {}),
              ...(body.no_telepon ? { no_telepon: String(body.no_telepon).trim() } : {}),
              ...(validIdBiro !== undefined ? { id_biro: validIdBiro } : {}),
            },
          })
        }
        if (booking.id_transaksi) {
          const nominal =
            body.harga !== undefined ? Math.max(0, Number(body.harga) || 0) : undefined
          await tx.transaksi.update({
            where: { id: booking.id_transaksi },
            data: {
              ...(nominal !== undefined ? { subtotal: nominal, total: nominal } : {}),
              ...(body.metode_pembayaran ? { metode_pembayaran: String(body.metode_pembayaran) as any } : {}),
              ...(body.tanggal_bayar ? { tanggal_bayar: new Date(String(body.tanggal_bayar)) } : {}),
              ...(validIdBiro !== undefined
                ? {
                    biro_tenant: validIdBiro
                      ? { connect: { id: validIdBiro } }
                      : { disconnect: true },
                  }
                : {}),
            },
          })
        }
        const prevRiwayat = (booking.riwayat_kesehatan as Record<string, any>) || {}
        const prismaStatus =
          validStatusPengerjaan === 'MENUNGGU_REVIEW' ||
          validStatusPengerjaan === 'SEDANG_DIREVIEW'
            ? 'SEDANG_DIREVIEW'
            : validStatusPengerjaan
        const updatedBooking = await tx.bookingPsikotes.update({
          where: { id: bookingId },
          data: {
            ...(body.id_paket ? { id_paket: String(body.id_paket) } : {}),
            ...(body.id_psikolog !== undefined ? { id_psikolog: body.id_psikolog || null } : {}),
            ...(prismaStatus ? { status_pengerjaan: prismaStatus as any } : {}),
            riwayat_kesehatan: {
              ...prevRiwayat,
              catatan: body.catatan ?? prevRiwayat.catatan ?? null,
              tanggal_tes: body.tanggal_tes ?? prevRiwayat.tanggal_tes ?? null,
            },
          },
          include: {
            client: true,
            paket: true,
            psikolog: { include: { account: true } },
            transaksi: true,
          },
        })

        // Sinkronkan snapshot invoice jika invoice untuk transaksi ini sudah pernah diterbitkan
        if (booking.id_transaksi && updatedBooking.transaksi) {
          const existingInv = await tx.invoice.findUnique({
            where: { id_transaksi: booking.id_transaksi },
            select: { id: true },
          })
          if (existingInv) {
            const riw = (updatedBooking.riwayat_kesehatan as Record<string, any>) || {}
            const parsedSesi = riw.tanggal_tes ? new Date(String(riw.tanggal_tes)) : null
            const tanggalSesi =
              parsedSesi && !Number.isNaN(parsedSesi.getTime())
                ? parsedSesi
                : updatedBooking.transaksi.createdAt
            const namaPsikolog =
              updatedBooking.psikolog?.nama_gelar ??
              updatedBooking.psikolog?.account?.nama ??
              'Belum Ditentukan'

            await tx.invoice.update({
              where: { id: existingInv.id },
              data: {
                nama_client: updatedBooking.client?.nama ?? 'Peserta',
                no_wa_client: updatedBooking.client?.no_telepon ?? null,
                nama_psikolog: namaPsikolog,
                judul_layanan: updatedBooking.paket?.judul ?? 'Layanan Empathika',
                tanggal_sesi: tanggalSesi,
                jenis_sesi: 'OFFLINE',
                harga: updatedBooking.transaksi.total,
                metode_bayar: updatedBooking.transaksi.metode_pembayaran,
                tanggal_bayar: updatedBooking.transaksi.tanggal_bayar ?? null,
              },
            })
          }
        }
      })

      return reply.code(200).send({
        success: true,
        message: 'Data peserta psikotes berhasil diperbarui.',
      })
    },
  })
}

