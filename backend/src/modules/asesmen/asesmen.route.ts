import type { FastifyInstance } from 'fastify'

export default async function asesmenRoutes(fastify: FastifyInstance) {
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
    return reply.code(200).send({
      success: true,
      data: items,
    })
  })
}

