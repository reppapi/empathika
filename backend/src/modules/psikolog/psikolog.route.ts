import type { FastifyInstance } from 'fastify'
import { PsikologController } from './psikolog.controller'
import { adminGuard } from '../../middlewares/admin-guard'
import { psikologGuard } from '../../middlewares/psikolog-guard'
import {
  getJadwalTersediaQuerySchema,
  getJadwalPsikologMeQuerySchema,
  getAllPsikologQuerySchema,
  createJadwalSlotSchema,
  createBulkJadwalSlotSchema,
  updatePsikologProfileSchema,
  registerPsikologBaruSchema,
} from './psikolog.schema'

export default async function psikologRoutes(fastify: FastifyInstance) {
  const controller = new PsikologController(fastify)

  // ── 1. Rute Publik untuk Klien (Tamu) ───────────────────────────
  // Mengambil slot jadwal yang TERSEDIA berdasarkan tanggal
  fastify.get('/jadwal-tersedia', {
    schema: {
      tags: ['Psikolog & Jadwal'],
      summary: 'Ambil slot jadwal ketersediaan untuk klien',
      querystring: getJadwalTersediaQuerySchema,
    },
    handler: controller.getJadwalTersedia,
  })

  // Daftar psikolog aktif (atau filter status untuk admin)
  fastify.get('/', {
    schema: {
      tags: ['Psikolog'],
      summary: 'Daftar psikolog (dengan opsi filter status)',
      querystring: getAllPsikologQuerySchema,
    },
    handler: controller.getAll,
  })

  // Detail profil psikolog
  fastify.get('/:id', {
    schema: { tags: ['Psikolog'], summary: 'Detail psikolog berdasarkan ID' },
    handler: controller.getById,
  })

  // ── 2. Rute Portal Psikolog ──────────────────────────────────────
  // Psikolog melihat jadwal mingguan & sesi yang sudah dibooking
  fastify.get('/me/jadwal', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Jadwal mingguan & agenda sesi milik psikolog yang login',
      security: [{ bearerAuth: [] }],
      querystring: getJadwalPsikologMeQuerySchema,
    },
    handler: controller.getJadwalSaya,
  })

  // Psikolog membuka slot jam ketersediaan baru
  fastify.post('/me/jadwal-slots', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Buka slot jam ketersediaan baru',
      security: [{ bearerAuth: [] }],
      body: createJadwalSlotSchema,
    },
    handler: controller.createJadwalSlot,
  })

  // Psikolog membuka banyak slot jam ketersediaan sekaligus dalam 1 request
  fastify.post('/me/jadwal-slots/bulk', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Buka banyak slot jam ketersediaan sekaligus',
      security: [{ bearerAuth: [] }],
      body: createBulkJadwalSlotSchema,
    },
    handler: controller.createBulkJadwalSlots,
  })

  // Psikolog menghapus slot jam yang belum dibooking
  fastify.delete('/me/jadwal-slots/:id', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Hapus slot jam ketersediaan yang belum dibooking',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.deleteJadwalSlot,
  })

  // Psikolog melihat profilnya sendiri
  fastify.get('/me/profile', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Profil psikolog yang sedang login',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getMyProfile,
  })

  // Psikolog mengubah profilnya sendiri
  fastify.put('/me/profile', {
    preHandler: [psikologGuard],
    schema: {
      tags: ['Psikolog - Portal'],
      summary: 'Ubah profil psikolog yang sedang login',
      security: [{ bearerAuth: [] }],
      body: updatePsikologProfileSchema,
    },
    handler: controller.updateMyProfile,
  })

  // ── 3. Rute Pengelolaan Psikolog oleh Admin ───────────────────────
  fastify.post('/tambah', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Psikolog - Admin'],
      summary: 'Tambah tenaga ahli baru oleh admin (buat Akun & Profil Psikolog di DB)',
      body: registerPsikologBaruSchema,
    },
    handler: controller.registerPsikologBaru,
  })

  fastify.post('/', {
    preHandler: [adminGuard],
    schema: { tags: ['Psikolog - Admin'], security: [{ bearerAuth: [] }] },
    handler: controller.create,
  })

  fastify.put('/:id', {
    preHandler: [adminGuard],
    schema: { tags: ['Psikolog - Admin'], security: [{ bearerAuth: [] }] },
    handler: controller.update,
  })

  fastify.patch('/:id', {
    preHandler: [adminGuard],
    schema: { tags: ['Psikolog - Admin'], security: [{ bearerAuth: [] }] },
    handler: controller.update,
  })

  fastify.delete('/:id', {
    preHandler: [adminGuard],
    schema: { tags: ['Psikolog - Admin'], security: [{ bearerAuth: [] }] },
    handler: controller.remove,
  })
}
