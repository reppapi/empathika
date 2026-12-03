import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { adminGuard } from '../../middlewares/admin-guard'
import { createIpRateLimiter } from '../../utils/rate-limit'
import { InternshipRepository } from './internship.repository'
import { InternshipService } from './internship.service'
import { InternshipController } from './internship.controller'
import {
  createInternshipApplicationSchema,
  createInternshipPositionSchema,
  internshipIdParamsSchema,
  updateInternshipApplicationStatusSchema,
  updateInternshipPositionSchema,
  updateInternshipPositionsSchema,
} from './internship.schema'

export const internshipRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const repo = new InternshipRepository(fastify.prisma)
  const service = new InternshipService(repo)
  const controller = new InternshipController(service)

  fastify.get('/public', {
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan daftar posisi internship yang terbuka untuk publik dari database',
    },
    handler: controller.getPublicPositions,
  })

  fastify.get('/public/:id', {
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan detail satu posisi internship untuk publik / apply dari database',
      params: internshipIdParamsSchema,
    },
    handler: controller.getPublicPositionById,
  })

  fastify.get('/', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan seluruh data posisi internship untuk dashboard admin dari database',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getPositions,
  })

  fastify.get('/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan detail satu posisi internship dari database',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
    },
    handler: controller.getPositionById,
  })

  fastify.post('/', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Menambahkan lowongan posisi internship baru ke database',
      security: [{ bearerAuth: [] }],
      body: createInternshipPositionSchema,
    },
    handler: controller.createPosition,
  })

  fastify.put('/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Memperbarui data lowongan posisi internship di database',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
      body: updateInternshipPositionSchema,
    },
    handler: controller.updatePosition,
  })

  fastify.patch('/:id/toggle', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mengubah status visibilitas lowongan posisi (buka/tutup) di database',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
    },
    handler: controller.togglePositionStatus,
  })

  fastify.delete('/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Menghapus posisi internship dari database',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
    },
    handler: controller.deletePosition,
  })

  fastify.put('/', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Sinkronisasi seluruh daftar posisi internship ke database',
      security: [{ bearerAuth: [] }],
      body: updateInternshipPositionsSchema,
    },
    handler: controller.syncPositions,
  })

  const applyRateLimiter = createIpRateLimiter({
    keyPrefix: 'internship-apply',
    max: 5,
    windowMs: 15 * 60 * 1000,
    message: 'Terlalu banyak percobaan pengiriman lamaran. Silakan coba lagi dalam beberapa menit.',
  })

  const uploadRateLimiter = createIpRateLimiter({
    keyPrefix: 'internship-upload',
    max: 10,
    windowMs: 15 * 60 * 1000,
    message: 'Terlalu banyak percobaan unggah berkas. Silakan coba lagi dalam beberapa menit.',
  })

  fastify.post('/apply', {
    preHandler: [applyRateLimiter],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Klien mengirimkan formulir lamaran magang dan jawaban pertanyaan',
      body: createInternshipApplicationSchema,
    },
    handler: controller.createApplication,
  })

  fastify.post('/upload-file', {
    preHandler: [uploadRateLimiter],
    schema: {
      tags: ['Admin - Internship'],
      summary:
        'Upload berkas CV atau portofolio pelamar internship (PDF, DOC, DOCX, ZIP, Gambar, maks 1.000 KB)',
      consumes: ['multipart/form-data'],
    },
    validatorCompiler: () => () => true,
    serializerCompiler: () => (data) => JSON.stringify(data),
    handler: controller.uploadFile,
  })

  fastify.get('/applications', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan daftar seluruh pelamar internship dari database',
      security: [{ bearerAuth: [] }],
    },
    handler: controller.getApplications,
  })

  fastify.get('/applications/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Mendapatkan detail jawaban dan profil satu pelamar internship',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
    },
    handler: controller.getApplicationById,
  })

  fastify.patch('/applications/:id/status', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Memperbarui status lamaran (Menunggu, Review, Diterima, Ditolak) dan catatan',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
      body: updateInternshipApplicationStatusSchema,
    },
    handler: controller.updateApplicationStatus,
  })

  fastify.delete('/applications/:id', {
    preHandler: [adminGuard],
    schema: {
      tags: ['Admin - Internship'],
      summary: 'Menghapus data pelamar internship dari database',
      security: [{ bearerAuth: [] }],
      params: internshipIdParamsSchema,
    },
    handler: controller.deleteApplication,
  })
}
