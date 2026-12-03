import type { FastifyRequest, FastifyReply } from 'fastify'
import { extname } from 'node:path'
import { uploadToStorage } from '../../lib/r2-storage'
import { KerjaSamaService } from './kerja-sama.service'
import type {
  CreatePengajuanInput,
  GetPengajuanQuery,
  UpdatePengajuanStatusInput,
  CreateProgramInput,
  UpdateProgramInput,
  UpdateFormulirInput,
} from './kerja-sama.schema'

export class KerjaSamaController {
  private service: KerjaSamaService

  constructor(fastify: any) {
    this.service = new KerjaSamaService(fastify)
  }

  private handleError = (reply: FastifyReply, err: any, fallbackMessage: string) => {
    const statusCode = typeof err?.statusCode === 'number' ? err.statusCode : 500
    if (statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({ success: false, message: err.message })
    }
    reply.log.error(err)
    return reply.code(500).send({ success: false, message: fallbackMessage })
  }

  // ── 1. Pengajuan Kerja Sama (Leads) ─────────────────────────────────────────

  createPengajuan = async (
    request: FastifyRequest<{ Body: CreatePengajuanInput }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.createPengajuan(request.body)
      reply.code(201).send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengirimkan pengajuan kerja sama')
    }
  }

  getPengajuanList = async (
    request: FastifyRequest<{ Querystring: GetPengajuanQuery }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.getPengajuanList(request.query)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil daftar pengajuan kerja sama')
    }
  }

  getPengajuanById = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.getPengajuanById(request.params.id)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil detail pengajuan kerja sama')
    }
  }

  updatePengajuanStatus = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdatePengajuanStatusInput
    }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.updatePengajuanStatus(request.params.id, request.body)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui status pengajuan kerja sama')
    }
  }

  deletePengajuan = async (
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: { hard?: boolean | string }
    }>,
    reply: FastifyReply
  ) => {
    try {
      const isHard = String(request.query?.hard) === 'true' || request.query?.hard === true
      const result = await this.service.deletePengajuan(request.params.id, isHard)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menghapus pengajuan kerja sama')
    }
  }

  restorePengajuan = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.restorePengajuan(request.params.id)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memulihkan pengajuan kerja sama')
    }
  }

  // ── 2. Program Kerja Sama ───────────────────────────────────────────────────

  private isAdminRequest = async (request: FastifyRequest): Promise<boolean> => {
    if (!request.headers.authorization?.startsWith('Bearer ')) return false
    try {
      const payload = (await (request as any).jwtVerify()) as { role?: string }
      return payload?.role === 'ADMIN'
    } catch {
      return false
    }
  }

  getAllPrograms = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const isAdmin = await this.isAdminRequest(request)
      const result = await this.service.getAllPrograms(!isAdmin)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil daftar program kerja sama')
    }
  }

  getProgramByIdOrSlug = async (
    request: FastifyRequest<{ Params: { idOrSlug: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const isAdmin = await this.isAdminRequest(request)
      const result = await this.service.getProgramByIdOrSlug(request.params.idOrSlug, !isAdmin)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil detail program kerja sama')
    }
  }

  createProgram = async (
    request: FastifyRequest<{ Body: CreateProgramInput }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.createProgram(request.body)
      reply.code(201).send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menambahkan program kerja sama')
    }
  }

  updateProgram = async (
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateProgramInput }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.updateProgram(request.params.id, request.body)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui program kerja sama')
    }
  }

  deleteProgram = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.deleteProgram(request.params.id)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menghapus program kerja sama')
    }
  }

  // ── 3. Formulir Kerja Sama ──────────────────────────────────────────────────

  getAllFormulir = async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const result = await this.service.getAllFormulir()
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil daftar konfigurasi formulir')
    }
  }

  getFormulirBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.getFormulirBySlug(request.params.slug)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil konfigurasi formulir')
    }
  }

  updateFormulir = async (
    request: FastifyRequest<{ Params: { slug: string }; Body: UpdateFormulirInput }>,
    reply: FastifyReply
  ) => {
    try {
      const result = await this.service.updateFormulir(request.params.slug, request.body)
      reply.send(result)
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui konfigurasi formulir')
    }
  }

  uploadProposal = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await request.file()
      if (!data) {
        return reply.code(400).send({
          success: false,
          message: 'Tidak ada file yang diunggah',
        })
      }

      const ALLOWED_MIME_EXTENSIONS: Record<string, string[]> = {
        'application/pdf': ['.pdf'],
        'application/msword': ['.doc'],
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
        'application/vnd.ms-excel': ['.xls'],
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
        'image/jpeg': ['.jpg', '.jpeg'],
        'image/png': ['.png'],
        'image/webp': ['.webp'],
      }

      const allowedExts = ALLOWED_MIME_EXTENSIONS[data.mimetype]
      if (!allowedExts) {
        return reply.code(400).send({
          success: false,
          message:
            'Format file tidak didukung. Harap unggah file PDF, Word (DOC/DOCX), Excel (XLS/XLSX), atau Gambar (JPG/PNG/WEBP).',
        })
      }

      const originalName = data.filename || ''
      const ext = extname(originalName).toLowerCase()
      if (!ext || !allowedExts.includes(ext)) {
        return reply.code(400).send({
          success: false,
          message:
            'Ekstensi file tidak valid atau tidak sesuai dengan tipe file yang diizinkan.',
        })
      }

      const MAX_SIZE = 1000 * 1024 // 1.000 KB
      let totalBytes = 0
      const chunks: Buffer[] = []

      for await (const chunk of data.file) {
        totalBytes += chunk.length
        if (totalBytes > MAX_SIZE) {
          return reply.code(413).send({
            success: false,
            message: 'Ukuran file terlalu besar. Maksimal 1.000 KB.',
          })
        }
        chunks.push(chunk)
      }

      const cleanBaseName = originalName
        .slice(0, -ext.length)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40)
      const filename = `${Date.now()}_${cleanBaseName || 'proposal'}${ext}`

      const { url } = await uploadToStorage({
        buffer: Buffer.concat(chunks),
        key: `proposals/${filename}`,
        contentType: data.mimetype,
        visibility: 'private',
        localSubdir: 'proposals',
        filename,
      })

      return reply.code(200).send({
        success: true,
        message: 'Proposal berhasil diunggah',
        data: {
          url,
          filename,
          originalName,
          size: totalBytes,
        },
      })
    } catch (err: any) {
      request.log.error(err)
      return reply.code(500).send({
        success: false,
        message: 'Terjadi kesalahan saat mengunggah file proposal',
      })
    }
  }
}
