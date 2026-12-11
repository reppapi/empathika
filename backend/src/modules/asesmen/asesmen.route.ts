import type { FastifyInstance } from 'fastify'
import { adminGuard } from '../../middlewares/admin-guard'

export default async function asesmenRoutes(fastify: FastifyInstance) {
  // Publik: daftar modul aktif untuk katalog /layanan/asesmen
  fastify.get('/', async (_request, reply) => {
    const items = await (fastify as any).prisma.katalogAsesmen.findMany({
      where: { aktif: true },
      orderBy: { urutan: 'asc' },
      select: {
        id: true,
        judul: true,
        kategori: true,
        deskripsi: true,
        urutan: true,
      },
    })
    return reply.code(200).send({ success: true, data: items })
  })

  // Admin: semua modul (termasuk nonaktif)
  fastify.get('/admin', { preHandler: [adminGuard] }, async (_request, reply) => {
    const items = await (fastify as any).prisma.katalogAsesmen.findMany({
      orderBy: { urutan: 'asc' },
    })
    return reply.code(200).send({ success: true, data: items })
  })

  // Admin: tambah modul baru
  fastify.post('/', { preHandler: [adminGuard] }, async (request, reply) => {
    const body = (request.body || {}) as {
      judul?: string
      kategori?: string
      deskripsi?: string
      urutan?: number
      aktif?: boolean
    }
    if (!body.judul?.trim() || !body.kategori?.trim() || !body.deskripsi?.trim()) {
      return reply.code(400).send({
        success: false,
        message: 'Judul, kategori, dan deskripsi wajib diisi.',
      })
    }
    let nextUrutan = Number(body.urutan)
    if (!Number.isFinite(nextUrutan)) {
      const agg = await (fastify as any).prisma.katalogAsesmen.aggregate({
        _max: { urutan: true },
      })
      nextUrutan = (agg?._max?.urutan ?? 0) + 1
    }
    const created = await (fastify as any).prisma.katalogAsesmen.create({
      data: {
        judul: body.judul.trim(),
        kategori: body.kategori.trim(),
        deskripsi: body.deskripsi.trim(),
        urutan: nextUrutan,
        aktif: body.aktif !== undefined ? Boolean(body.aktif) : true,
      },
    })
    return reply.code(201).send({ success: true, data: created })
  })

  // Admin: edit / toggle aktif modul
  fastify.patch('/:id', { preHandler: [adminGuard] }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = (request.body || {}) as {
      judul?: string
      kategori?: string
      deskripsi?: string
      urutan?: number
      aktif?: boolean
    }
    const updated = await (fastify as any).prisma.katalogAsesmen.update({
      where: { id },
      data: {
        ...(body.judul !== undefined ? { judul: body.judul.trim() } : {}),
        ...(body.kategori !== undefined ? { kategori: body.kategori.trim() } : {}),
        ...(body.deskripsi !== undefined ? { deskripsi: body.deskripsi.trim() } : {}),
        ...(body.urutan !== undefined ? { urutan: Number(body.urutan) } : {}),
        ...(body.aktif !== undefined ? { aktif: Boolean(body.aktif) } : {}),
      },
    })
    return reply.code(200).send({ success: true, data: updated })
  })

  // Admin: hapus modul
  fastify.delete('/:id', { preHandler: [adminGuard] }, async (request, reply) => {
    const { id } = request.params as { id: string }
    await (fastify as any).prisma.katalogAsesmen.delete({ where: { id } })
    return reply.code(200).send({ success: true, message: 'Modul asesmen berhasil dihapus.' })
  })
}
