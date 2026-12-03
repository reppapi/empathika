import type { FastifyRequest, FastifyReply } from 'fastify'
import { extname } from 'node:path'
import { uploadToStorage } from '../../lib/r2-storage'
import { InternshipService } from './internship.service'
import type {
  CreateInternshipApplicationInput,
  CreateInternshipPositionInput,
  InternshipIdParams,
  UpdateInternshipApplicationStatusInput,
  UpdateInternshipPositionInput,
  UpdateInternshipPositionsInput,
} from './internship.schema'

const ALLOWED_MIME_EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip'],
  'application/x-zip': ['.zip'],
}

export class InternshipController {
  constructor(private readonly service: InternshipService) {}

  private handleError = (
    reply: FastifyReply,
    err: any,
    fallbackMessage: string,
    notFoundStatus: 400 | 404 = 404
  ) => {
    if (err?.message?.includes('sudah mengirimkan lamaran')) {
      return reply.code(409).send({
        success: false,
        message: err.message,
      })
    }
    if (err?.message?.includes('tidak ditemukan')) {
      return reply.code(notFoundStatus).send({
        success: false,
        message: err.message,
      })
    }
    reply.log.error(err)
    return reply.code(500).send({
      success: false,
      message: fallbackMessage,
    })
  }

  getPublicPositions = async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await this.service.getPositions(true)
      return reply.code(200).send({ success: true, data })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil daftar posisi internship publik')
    }
  }

  getPositions = async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await this.service.getPositions(false)
      return reply.code(200).send({ success: true, data })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil daftar posisi internship untuk admin')
    }
  }

  private fetchPositionById = async (id: string, onlyOpen: boolean, reply: FastifyReply) => {
    try {
      const data = await this.service.getPositionById(id, onlyOpen)
      return reply.code(200).send({ success: true, data })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil detail posisi internship')
    }
  }

  getPublicPositionById = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => this.fetchPositionById(request.params.id, true, reply)

  getPositionById = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => this.fetchPositionById(request.params.id, false, reply)

  createPosition = async (
    request: FastifyRequest<{ Body: CreateInternshipPositionInput }>,
    reply: FastifyReply
  ) => {
    try {
      const created = await this.service.createPosition(request.body)
      return reply.code(201).send({
        success: true,
        message: 'Posisi internship berhasil ditambahkan ke database',
        data: created,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menambahkan posisi internship ke database')
    }
  }

  updatePosition = async (
    request: FastifyRequest<{ Params: InternshipIdParams; Body: UpdateInternshipPositionInput }>,
    reply: FastifyReply
  ) => {
    try {
      const updated = await this.service.updatePosition(request.params.id, request.body)
      return reply.code(200).send({
        success: true,
        message: 'Posisi internship berhasil diperbarui di database',
        data: updated,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui posisi internship')
    }
  }

  togglePositionStatus = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => {
    try {
      const updated = await this.service.togglePositionStatus(request.params.id)
      return reply.code(200).send({
        success: true,
        message: 'Status visibilitas posisi internship berhasil diubah',
        data: updated,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengubah status posisi internship')
    }
  }

  deletePosition = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => {
    try {
      await this.service.deletePosition(request.params.id)
      return reply.code(200).send({
        success: true,
        message: 'Posisi internship berhasil dihapus dari database',
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menghapus posisi internship')
    }
  }

  syncPositions = async (
    request: FastifyRequest<{ Body: UpdateInternshipPositionsInput }>,
    reply: FastifyReply
  ) => {
    try {
      const updated = await this.service.syncAllPositions(request.body.positions)
      return reply.code(200).send({
        success: true,
        message: 'Daftar posisi internship berhasil disimpan ke database',
        data: updated,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui posisi internship')
    }
  }

  getApplications = async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await this.service.getApplications()
      return reply.code(200).send({
        success: true,
        message: 'Berhasil mengambil daftar pelamar internship dari database',
        data,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil data pelamar internship')
    }
  }

  getApplicationById = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => {
    try {
      const data = await this.service.getApplicationById(request.params.id)
      return reply.code(200).send({
        success: true,
        message: 'Berhasil mengambil detail pelamar internship dari database',
        data,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengambil detail pelamar internship')
    }
  }

  createApplication = async (
    request: FastifyRequest<{ Body: CreateInternshipApplicationInput }>,
    reply: FastifyReply
  ) => {
    try {
      const created = await this.service.createApplication(request.body)
      return reply.code(201).send({
        success: true,
        message: 'Lamaran internship berhasil dikirimkan ke database',
        data: created,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal mengirimkan lamaran internship', 400)
    }
  }

  updateApplicationStatus = async (
    request: FastifyRequest<{
      Params: InternshipIdParams
      Body: UpdateInternshipApplicationStatusInput
    }>,
    reply: FastifyReply
  ) => {
    try {
      const updated = await this.service.updateApplicationStatus(
        request.params.id,
        request.body.status,
        request.body.catatanAdmin
      )
      return reply.code(200).send({
        success: true,
        message: 'Status lamaran internship berhasil diperbarui di database',
        data: updated,
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal memperbarui status lamaran internship')
    }
  }

  deleteApplication = async (
    request: FastifyRequest<{ Params: InternshipIdParams }>,
    reply: FastifyReply
  ) => {
    try {
      await this.service.deleteApplication(request.params.id)
      return reply.code(200).send({
        success: true,
        message: 'Data pelamar internship berhasil dihapus dari database',
      })
    } catch (err: any) {
      return this.handleError(reply, err, 'Gagal menghapus data pelamar internship')
    }
  }

  uploadFile = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = await request.file()
      if (!data) {
        return reply.code(400).send({
          success: false,
          message: 'Tidak ada berkas yang diunggah',
        })
      }

      const allowedExts = ALLOWED_MIME_EXTENSIONS[data.mimetype]
      if (!allowedExts) {
        return reply.code(400).send({
          success: false,
          message:
            'Format berkas tidak didukung. Harap unggah berkas PDF, Word (DOC/DOCX), ZIP, atau Gambar (JPG/PNG/WEBP).',
        })
      }

      const originalName = data.filename || ''
      const ext = extname(originalName).toLowerCase()
      if (!ext || !allowedExts.includes(ext)) {
        return reply.code(400).send({
          success: false,
          message:
            'Ekstensi berkas tidak valid atau tidak sesuai dengan tipe berkas yang diizinkan.',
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
            message: 'Ukuran berkas terlalu besar. Maksimal 1.000 KB.',
          })
        }
        chunks.push(chunk)
      }

      const cleanBaseName = originalName
        .slice(0, -ext.length)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40)
      const filename = `${Date.now()}_${cleanBaseName || 'berkas'}${ext}`

      const { url } = await uploadToStorage({
        buffer: Buffer.concat(chunks),
        key: `internship/${filename}`,
        contentType: data.mimetype,
        visibility: 'private',
        localSubdir: 'internship',
        filename,
      })

      return reply.code(200).send({
        success: true,
        message: 'Berkas berhasil diunggah',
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
        message: 'Terjadi kesalahan saat mengunggah berkas',
      })
    }
  }
}
