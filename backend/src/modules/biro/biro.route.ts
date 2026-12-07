import type { FastifyInstance } from "fastify"
import { BiroController } from "./biro.controller"
import { biroGuard } from "../../middlewares/account-guard"
import { adminGuard } from "../../middlewares/admin-guard"
import { createRateLimiter } from "../../middlewares/rate-limit"
import { getAdminJadwalQuerySchema } from "../booking/booking.schema"
import {
  biroAccountIdParamsSchema,
  updateBiroAccountSchema,
  createBiroSchema,
  updateBiroProfileSchema,
  getPublicBiroParamsSchema,
  getPublicBiroPsikologQuerySchema,
  getPublicBiroPsikologDetailParamsSchema,
  getPublicBiroLayananQuerySchema,
  getPublicBiroJadwalQuerySchema,
  createPublicBiroBookingSchema,
  getPublicBiroBookingStatusParamsSchema,
  sendPublicBiroContactSchema,
  updateBiroGallerySchema,
} from "./biro.schema"

export default async function biroRoutes(fastify: FastifyInstance) {
  const controller = new BiroController(fastify)

  // ==========================================
  // 1. MANAJEMEN AKUN INTERNAL BIRO (PORTAL)
  // ==========================================

  // GET /biro/accounts - Mengambil semua daftar akun Biro (untuk cek akun & ID aktivasi)
  fastify.get("/accounts", {
    preHandler: [adminGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Mendapatkan seluruh daftar akun Biro (bisa cek ID & status aktivasi)",
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getAll,
  })

  // POST /biro/admin/create - Admin membuat akun Biro baru + link aktivasi
  fastify.post("/admin/create", {
    preHandler: [adminGuard],
    schema: {
      tags: ["Biro - Admin"],
      summary: "Admin membuat akun Biro baru dengan link aktivasi",
      security: [{ bearerAuth: [] }],
      body: createBiroSchema,
    },
    handler: controller.createBiro,
  })

  // GET /biro/admin/:accountId - Admin mengambil detail akun Biro berdasarkan accountId
  fastify.get("/admin/:accountId", {
    preHandler: [adminGuard],
    schema: {
      tags: ["Biro - Admin"],
      summary: "Admin mendapatkan detail akun Biro berdasarkan accountId",
      security: [{ bearerAuth: [] }],
      params: biroAccountIdParamsSchema,
    },
    handler: controller.getBiroById,
  })

  // PUT /biro/admin/:accountId - Admin memperbarui profil Biro
  fastify.put("/admin/:accountId", {
    preHandler: [adminGuard],
    schema: {
      tags: ["Biro - Admin"],
      summary: "Admin memperbarui profil Biro (nama, slug, deskripsi, dsb.)",
      security: [{ bearerAuth: [] }],
      params: biroAccountIdParamsSchema,
      body: updateBiroProfileSchema,
    },
    handler: controller.updateBiroProfile,
  })

  // GET /biro/account - Mendapatkan detail akun Biro yang sedang login
  fastify.get("/account", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Mendapatkan profil akun Biro yang sedang login",
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getMyAccount,
  })

  // PUT /biro/account - Ganti email dan password akun Biro
  fastify.put("/account", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Memperbarui email dan kata sandi akun Biro",
      security: [{ bearerAuth: [] }],
      body: updateBiroAccountSchema,
    },
    handler: controller.updateAccount,
  })

  // PUT /biro/profile - Biro memperbarui profil lembaga miliknya sendiri
  fastify.put("/profile", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Memperbarui profil lembaga Biro yang sedang login",
      security: [{ bearerAuth: [] }],
      body: updateBiroProfileSchema,
    },
    handler: controller.updateMyBiroProfile,
  })

  // GET /biro/gallery - Biro mengambil 6 slot galeri foto kegiatan
  fastify.get("/gallery", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Mendapatkan daftar 6 foto kegiatan Biro untuk halaman Tentang Kami",
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getMyBiroGallery,
  })

  // PUT /biro/gallery - Biro memperbarui 6 slot galeri foto kegiatan
  fastify.put("/gallery", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Akun"],
      summary: "Memperbarui daftar 6 foto kegiatan Biro untuk halaman Tentang Kami",
      security: [{ bearerAuth: [] }],
      body: updateBiroGallerySchema,
    },
    handler: controller.updateMyBiroGallery,
  })

  // GET /biro/jadwal - Mendapatkan sesi dan slot jadwal khusus biro yang sedang login
  fastify.get("/jadwal", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Admin"],
      summary: "Mendapatkan sesi hari ini dan slot jadwal khusus untuk biro yang sedang login",
      security: [{ bearerAuth: [] }],
      querystring: getAdminJadwalQuerySchema,
    },
    handler: controller.getBiroJadwal,
  })

  // GET /biro/clients - Daftar klien naungan biro yang sedang login (konseling, psikotes, event)
  fastify.get("/clients", {
    preHandler: [biroGuard],
    schema: {
      tags: ["Biro - Admin"],
      summary: "Mendapatkan daftar klien naungan biro yang sedang login (konseling, psikotes, dan event)",
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getBiroClients,
  })



  // GET /biro/public/:slug - Profil utama website biro
  fastify.get("/public/:slug", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan profil publik biro berdasarkan slug untuk landing page website",
      params: getPublicBiroParamsSchema,
    },
    handler: controller.getPublicBiro,
  })

  // GET /biro/public/:slug/gallery - Galeri foto kegiatan biro (6 slot)
  fastify.get("/public/:slug/gallery", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan galeri foto kegiatan biro berdasarkan slug",
      params: getPublicBiroParamsSchema,
    },
    handler: controller.getPublicBiroGallery,
  })

  // GET /biro/public/:slug/psikolog - Daftar tenaga ahli & psikolog di biro
  fastify.get("/public/:slug/psikolog", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan daftar psikolog dan konselor yang bertugas di biro ini",
      params: getPublicBiroParamsSchema,
      querystring: getPublicBiroPsikologQuerySchema,
    },
    handler: controller.getPublicBiroPsikolog,
  })

  // GET /biro/public/:slug/psikolog/:psikologId - Detail satu psikolog di biro
  fastify.get("/public/:slug/psikolog/:psikologId", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan profil lengkap satu psikolog di biro beserta ketersediaan jadwal terdekat",
      params: getPublicBiroPsikologDetailParamsSchema,
    },
    handler: controller.getPublicBiroPsikologDetail,
  })

  // GET /biro/public/:slug/layanan - Daftar layanan aktif yang tersedia di biro
  fastify.get("/public/:slug/layanan", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan daftar layanan konseling dan asesmen aktif yang tersedia di biro",
      params: getPublicBiroParamsSchema,
      querystring: getPublicBiroLayananQuerySchema,
    },
    handler: controller.getPublicBiroLayanan,
  })

  // GET /biro/public/:slug/jadwal-tersedia - Slot jadwal ketersediaan di biro
  fastify.get("/public/:slug/jadwal-tersedia", {
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Mendapatkan slot jadwal ketersediaan konsultasi untuk klien di website biro",
      params: getPublicBiroParamsSchema,
      querystring: getPublicBiroJadwalQuerySchema,
    },
    handler: controller.getPublicBiroJadwal,
  })

  // POST /biro/public/:slug/booking - Klien memesan sesi konsultasi di biro
  fastify.post("/public/:slug/booking", {
    preHandler: [
      createRateLimiter({
        windowMs: 60 * 1000,
        max: 8,
        message: "Terlalu banyak permintaan pemesanan sesi dari perangkat Anda. Silakan tunggu 1 menit sebelum memesan kembali.",
      }),
    ],
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Klien melakukan reservasi booking konsultasi mandiri melalui website biro",
      params: getPublicBiroParamsSchema,
      body: createPublicBiroBookingSchema,
    },
    handler: controller.createPublicBiroBooking,
  })

  // GET /biro/public/:slug/booking/:kode_pesanan - Cek status booking pesanan klien
  fastify.get("/public/:slug/booking/:kode_pesanan", {
    preHandler: [
      createRateLimiter({
        windowMs: 60 * 1000,
        max: 30,
        message: "Terlalu banyak permintaan pengecekan status pesanan. Silakan tunggu sebentar.",
      }),
    ],
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Klien mengecek status booking konsultasi berdasarkan nomor atau kode pesanan",
      params: getPublicBiroBookingStatusParamsSchema,
    },
    handler: controller.getPublicBiroBookingStatus,
  })

  // POST /biro/public/:slug/kontak - Form pesan kontak pengunjung untuk biro
  fastify.post("/public/:slug/kontak", {
    preHandler: [
      createRateLimiter({
        windowMs: 60 * 1000,
        max: 5,
        message: "Terlalu banyak pesan kontak dikirim. Silakan tunggu 1 menit sebelum mengirim lagi.",
      }),
    ],
    schema: {
      tags: ["Biro - Website Publik (Client)"],
      summary: "Pengunjung mengirimkan pesan atau pertanyaan kontak langsung ke pihak biro",
      params: getPublicBiroParamsSchema,
      body: sendPublicBiroContactSchema,
    },
    handler: controller.sendPublicBiroContact,
  })
}
