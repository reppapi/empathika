import type { FastifyRequest, FastifyReply } from 'fastify'
import { TransaksiService } from './transaksi.service'
import type {
  CreateTransaksiInput,
  CreateCheckoutTransaksiInput,
  AdminTransaksiQueryInput,
} from './transaksi.schema'

export class TransaksiController {
  private service: TransaksiService
  private fastify: any

  constructor(fastify: any) {
    this.fastify = fastify
    this.service = new TransaksiService(fastify)
  }

  private async resolveBiroIdForUser(userId?: string): Promise<string | undefined> {
    if (!userId) return undefined
    const account = await (this.fastify as any).prisma.account.findUnique({
      where: { id: userId },
      select: { id_biro: true, owned_biro: { select: { id: true } } },
    })
    return account?.owned_biro?.[0]?.id || account?.id_biro || undefined
  }

  getAll = async (
    request: FastifyRequest<{ Querystring: AdminTransaksiQueryInput }>,
    reply: FastifyReply
  ) => {
    try {
      const user = (request as any).user
      let biroId = request.query?.biroId
      if (user?.role === 'BIRO') {
        biroId = await this.resolveBiroIdForUser(user.id)
        if (!biroId) {
          const page = Number(request.query?.page) || 1
          const limit = Number(request.query?.limit) || 10
          return reply.send({
            success: true,
            data: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
          })
        }
      }

      const result = await this.service.getAll({
        ...request.query,
        ...(biroId ? { biroId } : {}),
      })
      reply.send({
        success: true,
        data: result.data,
        pagination: result.pagination,
      })
    } catch (err: any) {
      reply.code(500).send({ error: 'Internal Server Error', message: err.message })
    }
  }

  getSummary = async (
    request: FastifyRequest<{ Querystring: { bulan?: string; tahun?: string; tanggal?: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const user = (request as any).user
      let biroId: string | undefined
      if (user?.role === 'BIRO') {
        biroId = (await this.resolveBiroIdForUser(user.id)) ?? '__UNLINKED_BIRO__'
      }

      const q = request.query
      const summary = await this.service.getSummary({
        bulan: q.bulan ? parseInt(q.bulan, 10) : undefined,
        tahun: q.tahun ? parseInt(q.tahun, 10) : undefined,
        tanggal: q.tanggal,
        biroId,
      })
      reply.send({ success: true, data: summary })
    } catch (err: any) {
      reply.code(500).send({ error: 'Internal Server Error', message: err.message })
    }
  }

  getMyTransaksi = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user as { id: string }
    const data = await this.service.getMyTransaksi(user.id)
    reply.send(data)
  }

  getById = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    try {
      const data = await this.service.getById(request.params.id)
      reply.send({ success: true, data })
    } catch (err: any) {
      reply.code(err.statusCode || 400).send({ error: err.name || 'Error', message: err.message })
    }
  }

  processRefund = async (
    request: FastifyRequest<{ Params: { id: string }; Body: { alasan: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const user = request.user as { id?: string; name?: string; role?: string; email?: string; biroId?: string }
      if (user?.role === 'ADMIN_BIRO') {
        return reply.code(403).send({
          error: 'Forbidden',
          message: 'Admin Biro tidak memiliki izin untuk memproses refund transaksi.',
        })
      }

      const adminName = user?.name || user?.email || 'Admin Empathika'
      const { alasan } = request.body

      const result = await this.service.processRefund({
        transaksiId: request.params.id,
        adminName,
        alasan,
      })
      reply.send(result)
    } catch (err: any) {
      const statusCode = err.statusCode || 400
      reply.code(statusCode).send({
        error: statusCode === 403 ? 'Forbidden' : statusCode === 409 ? 'Conflict' : statusCode === 422 ? 'Unprocessable Entity' : statusCode === 404 ? 'Not Found' : 'Bad Request',
        message: err.message,
        details: err.details,
      })
    }
  }

  /**
   * Endpoint Universal Checkout (Konseling, Event, Psikotes) -> Generate Xendit Invoice
   */
  checkout = async (
    request: FastifyRequest<{ Body: CreateCheckoutTransaksiInput }>,
    reply: FastifyReply
  ) => {
    try {
      const user = request.user as { id?: string } | undefined
      const result = await this.service.createUniversalCheckout(request.body, user?.id)
      reply.code(201).send({
        success: true,
        message: 'Berhasil membuat pesanan transaksi dan tautan pembayaran Xendit',
        data: result,
      })
    } catch (err: any) {
      reply.code(err.statusCode || 400).send({
        error: err.name || 'Bad Request',
        message: err.message || 'Gagal memproses transaksi checkout',
        details: err.details,
      })
    }
  }

  confirmSimulation = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        return reply.code(403).send({
          error: 'Forbidden',
          message: 'Simulasi pembayaran tidak tersedia di mode production',
        })
      }
      const result = await this.service.confirmSimulation(request.params.id)
      reply.send({
        success: true,
        message: 'Pembayaran simulasi berhasil diverifikasi dan status transaksi diperbarui',
        data: result,
      })
    } catch (err: any) {
      reply.code(err.statusCode || 400).send({
        error: err.name || 'Bad Request',
        message: err.message || 'Gagal memverifikasi simulasi pembayaran',
      })
    }
  }

  createPayment = async (request: FastifyRequest<{ Body: CreateTransaksiInput }>, reply: FastifyReply) => {
    try {
      const user = request.user as { id: string }
      const result = await this.service.createPayment(request.body, user.id)
      reply.code(201).send(result)
    } catch (err: any) {
      reply.code(err.statusCode || 400).send({
        error: err.name || 'Bad Request',
        message: err.message || 'Gagal inisiasi pembayaran',
      })
    }
  }

  getRekapPembagian = async (
    request: FastifyRequest<{
      Querystring: {
        id_psikolog?: string
        status?: 'BELUM_DICAIRKAN' | 'BERHASIL' | 'ALL'
        search?: string
        bulan?: string | number
        tahun?: string | number
        tanggal?: string
      }
    }>,
    reply: FastifyReply
  ) => {
    try {
      const q = request.query
      const bulan = q.bulan !== undefined && q.bulan !== '' ? Number(q.bulan) : undefined
      const tahun = q.tahun !== undefined && q.tahun !== '' ? Number(q.tahun) : undefined
      const data = await this.service.getRekapPembagianPsikolog({
        ...q,
        bulan,
        tahun,
      })
      reply.send({ success: true, data })
    } catch (err: any) {
      reply.code(500).send({ error: 'Internal Server Error', message: err.message })
    }
  }

  markPembagianDibayarkan = async (
    request: FastifyRequest<{
      Body: {
        idPembagian?: string
        idPsikolog?: string
        tanggalDibayarkan?: string
        dibayarkanOleh?: string
        catatan?: string
      }
    }>,
    reply: FastifyReply
  ) => {
    try {
      const user = (request as any).user
      const dibayarkanOleh = request.body.dibayarkanOleh || user?.nama || 'Direktur'
      const tanggal = request.body.tanggalDibayarkan ? new Date(request.body.tanggalDibayarkan) : new Date()

      const result = await this.service.markPembagianDibayarkan({
        idPembagian: request.body.idPembagian,
        idPsikolog: request.body.idPsikolog,
        tanggalDibayarkan: tanggal,
        dibayarkanOleh,
        catatan: request.body.catatan,
      })

      reply.send({
        success: true,
        message: 'Pembagian berhasil ditandai telah dibayarkan.',
        data: result,
      })
    } catch (err: any) {
      reply.code(err.statusCode || 400).send({ error: 'Bad Request', message: err.message })
    }
  }

  // ── PENDAPATAN BULANAN PSIKOLOG (self) ──
  getPendapatanSaya = async (
    request: FastifyRequest<{
      Querystring: {
        bulan?: string | number
        tahun?: string | number
      }
    }>,
    reply: FastifyReply
  ) => {
    try {
      const user = request.user as { id: string } | undefined
      if (!user?.id) {
        return reply.code(401).send({ error: 'Unauthorized', message: 'Token tidak valid' })
      }

      // Resolve account ID → psikolog ID
      const psikolog = await (request.server as any).prisma.psikolog.findUnique({
        where: { id_account: user.id },
        select: { id: true },
      })
      if (!psikolog) {
        return reply.code(404).send({ error: 'Not Found', message: 'Data psikolog tidak ditemukan' })
      }

      const now = new Date()
      const bulan = request.query.bulan !== undefined && request.query.bulan !== ''
        ? Number(request.query.bulan)
        : now.getMonth() + 1
      const tahun = request.query.tahun !== undefined && request.query.tahun !== ''
        ? Number(request.query.tahun)
        : now.getFullYear()

      const data = await this.service.getPendapatanBulanSaya({
        psikologId: psikolog.id,
        bulan,
        tahun,
      })

      reply.send({ success: true, data })
    } catch (err: any) {
      reply.code(500).send({ error: 'Internal Server Error', message: err.message })
    }
  }
}
