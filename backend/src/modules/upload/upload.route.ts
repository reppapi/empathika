import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import '@fastify/multipart'
import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { authGuard } from '../../middlewares/auth-guard'
import { hasAllowedDummyToken } from '../../middlewares/dev-bypass'
import { verifyHasilAccessToken } from '../psikotes/hasil-token'
import {
  resolveBiroIdForAccount,
  isDokumenKeyOwnedByBiro,
} from '../../lib/biro-access'
import { uploadToStorage, getSignedR2Url, isR2Configured } from '../../lib/r2-storage'

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_VIDEO_MIME = ['video/mp4']
const ALLOWED_PDF_MIME = ['application/pdf']
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5MB
const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024 // 100MB
const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024 // 10MB

async function uploadImageHandler(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = await request.file()

    if (!data) {
      return reply.code(400).send({
        success: false,
        message: 'Tidak ada file yang diupload',
      })
    }

    if (!ALLOWED_MIME.includes(data.mimetype)) {
      return reply.code(400).send({
        success: false,
        message: 'Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF',
      })
    }

    let totalBytes = 0
    const chunks: Buffer[] = []

    for await (const chunk of data.file) {
      totalBytes += chunk.length
      if (totalBytes > MAX_SIZE_BYTES) {
        return reply.code(413).send({
          success: false,
          message: 'Ukuran file terlalu besar. Maksimal 5MB',
        })
      }
      chunks.push(chunk)
    }

    const ext = extname(data.filename) || '.jpg'
    const filename = `${randomUUID()}${ext}`

    const { url } = await uploadToStorage({
      buffer: Buffer.concat(chunks),
      key: `images/${filename}`,
      contentType: data.mimetype,
      visibility: 'public',
      filename,
    })

    return reply.code(200).send({
      success: true,
      message: 'Gambar berhasil diupload',
      data: { url, filename },
    })
  } catch (err) {
    request.log.error(err)
    return reply.code(500).send({
      success: false,
      message: 'Terjadi kesalahan saat mengupload gambar',
    })
  }
}

async function uploadVideoHandler(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = await request.file()

    if (!data) {
      return reply.code(400).send({
        success: false,
        message: 'Tidak ada file yang diupload',
      })
    }

    if (!ALLOWED_VIDEO_MIME.includes(data.mimetype)) {
      return reply.code(400).send({
        success: false,
        message: 'Format file tidak didukung. Hanya file MP4 yang diizinkan.',
      })
    }

    let totalBytes = 0
    const chunks: Buffer[] = []

    for await (const chunk of data.file) {
      totalBytes += chunk.length
      if (totalBytes > MAX_VIDEO_SIZE_BYTES) {
        return reply.code(413).send({
          success: false,
          message: 'Ukuran file terlalu besar. Maksimal 100MB',
        })
      }
      chunks.push(chunk)
    }

    const ext = extname(data.filename) || '.mp4'
    const filename = `${randomUUID()}${ext}`

    const { url } = await uploadToStorage({
      buffer: Buffer.concat(chunks),
      key: `videos/${filename}`,
      contentType: data.mimetype,
      visibility: 'public',
      localSubdir: 'videos',
      filename,
    })

    return reply.code(200).send({
      success: true,
      message: 'Video berhasil diupload',
      data: { url, filename },
    })
  } catch (err) {
    request.log.error(err)
    return reply.code(500).send({
      success: false,
      message: 'Terjadi kesalahan saat mengupload video',
    })
  }
}

async function uploadPdfHandler(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = await request.file()

    if (!data) {
      return reply.code(400).send({
        success: false,
        message: 'Tidak ada file PDF yang diupload',
      })
    }

    const ext = extname(data.filename || '').toLowerCase()
    const isPdfMime = ALLOWED_PDF_MIME.includes(data.mimetype)
    if (!isPdfMime && ext !== '.pdf') {
      return reply.code(400).send({
        success: false,
        message: 'Format file tidak didukung. Hanya file PDF yang diizinkan.',
      })
    }

    let totalBytes = 0
    const chunks: Buffer[] = []

    for await (const chunk of data.file) {
      totalBytes += chunk.length
      if (totalBytes > MAX_PDF_SIZE_BYTES) {
        return reply.code(413).send({
          success: false,
          message: 'Ukuran file PDF terlalu besar. Maksimal 10MB',
        })
      }
      chunks.push(chunk)
    }

    const fileBuffer = Buffer.concat(chunks)
    if (fileBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return reply.code(400).send({
        success: false,
        message: 'File yang diunggah bukan dokumen PDF yang valid.',
      })
    }

    const filename = `${randomUUID()}.pdf`

    const { url } = await uploadToStorage({
      buffer: fileBuffer,
      key: `laporan-psikotes/${filename}`,
      contentType: 'application/pdf',
      visibility: 'private',
      localSubdir: 'laporan-psikotes',
      filename,
    })

    return reply.code(200).send({
      success: true,
      message: 'Dokumen PDF berhasil diupload',
      data: { url, filename },
    })
  } catch (err) {
    request.log.error(err)
    return reply.code(500).send({
      success: false,
      message: 'Terjadi kesalahan saat mengupload file PDF',
    })
  }
}

async function isAuthorizedForPrivateDokumen(
  request: FastifyRequest<{
    Params: { '*': string }
    Querystring: { bookingId?: string; token?: string }
  }>,
  key: string
): Promise<boolean> {
  // 1. Admin / Biro / Psikolog yang login via JWT atau dev bypass
  if (hasAllowedDummyToken(request)) return true
  try {
    await request.jwtVerify()
    const jwtUser = request.user as { id?: string; role?: string } | undefined
    const role = String(jwtUser?.role || '').toUpperCase()
    if (role === 'ADMIN' || role === 'PSIKOLOG') {
      return true
    }
    if (role === 'BIRO') {
      const biroId = await resolveBiroIdForAccount(request.server.prisma, jwtUser?.id)
      return isDokumenKeyOwnedByBiro(request.server.prisma, key, biroId)
    }
  } catch {
    // Lanjut cek token akses booking peserta
  }

  // 2. Peserta dengan bookingId + HMAC token yang cocok dengan file laporan booking tersebut
  const bookingId = String(request.query?.bookingId || '').trim()
  const token = String(request.query?.token || '').trim()
  if (!bookingId || !token || !verifyHasilAccessToken(bookingId, token)) {
    return false
  }

  const booking = await request.server.prisma.bookingPsikotes.findUnique({
    where: { id: bookingId },
    select: { riwayat_kesehatan: true, hasil_tes: true },
  })
  if (!booking) return false

  return JSON.stringify({
    riwayat_kesehatan: booking.riwayat_kesehatan,
    hasil_tes: booking.hasil_tes,
  }).includes(key)
}

async function getPrivateDokumenHandler(
  request: FastifyRequest<{
    Params: { '*': string }
    Querystring: { bookingId?: string; token?: string }
  }>,
  reply: FastifyReply
) {
  const key = request.params['*']
  if (!key || key.includes('..') || !isR2Configured()) {
    return reply.code(404).send({ success: false, message: 'Dokumen tidak ditemukan' })
  }

  const authorized = await isAuthorizedForPrivateDokumen(request, key)
  if (!authorized) {
    return reply.code(401).send({
      success: false,
      message: 'Akses dokumen ditolak. Silakan login atau gunakan tautan hasil resmi.',
    })
  }

  try {
    const signedUrl = await getSignedR2Url(key, 'private', 300)
    return reply.redirect(signedUrl)
  } catch (err) {
    request.log.error(err)
    return reply.code(404).send({ success: false, message: 'Dokumen tidak ditemukan' })
  }
}

async function getPublicMediaFallbackHandler(
  request: FastifyRequest<{ Params: { '*': string } }>,
  reply: FastifyReply
) {
  const key = request.params['*']
  if (!key || key.includes('..') || !isR2Configured()) {
    return reply.code(404).send({ success: false, message: 'Media tidak ditemukan' })
  }

  try {
    const signedUrl = await getSignedR2Url(key, 'public', 3600)
    return reply.redirect(signedUrl)
  } catch (err) {
    request.log.error(err)
    return reply.code(404).send({ success: false, message: 'Media tidak ditemukan' })
  }
}

export default async function uploadRoutes(fastify: FastifyInstance) {
  // Protected: Upload gambar (harus login)
  fastify.post('/image', {
    preHandler: [authGuard],
    schema: {
      tags: ['Upload'],
      summary: 'Upload gambar ke server (Wajib Login)',
      security: [{ bearerAuth: [] }],
      consumes: ['multipart/form-data'],
      hide: false,
    },
    validatorCompiler: () => () => true,
    serializerCompiler: () => (data) => JSON.stringify(data),
    handler: uploadImageHandler,
  })

  // Protected: Upload video (harus login)
  fastify.post('/video', {
    preHandler: [authGuard],
    schema: {
      tags: ['Upload'],
      summary: 'Upload video MP4 ke server (Wajib Login, maks 100MB)',
      security: [{ bearerAuth: [] }],
      consumes: ['multipart/form-data'],
      hide: false,
    },
    validatorCompiler: () => () => true,
    serializerCompiler: () => (data) => JSON.stringify(data),
    handler: uploadVideoHandler,
  })

  // Protected: Upload dokumen PDF laporan psikotes (harus login)
  fastify.post('/pdf', {
    preHandler: [authGuard],
    schema: {
      tags: ['Upload'],
      summary: 'Upload dokumen PDF hasil laporan ke server (Wajib Login, maks 10MB)',
      security: [{ bearerAuth: [] }],
      consumes: ['multipart/form-data'],
      hide: false,
    },
    validatorCompiler: () => () => true,
    serializerCompiler: () => (data) => JSON.stringify(data),
    handler: uploadPdfHandler,
  })

  // Akses file dari bucket private R2 via presigned URL sementara
  fastify.get('/dokumen/*', {
    schema: { hide: true },
    handler: getPrivateDokumenHandler,
  })

  // Fallback akses file bucket public R2 jika R2_PUBLIC_URL belum di-set
  fastify.get('/media/*', {
    schema: { hide: true },
    handler: getPublicMediaFallbackHandler,
  })
}
