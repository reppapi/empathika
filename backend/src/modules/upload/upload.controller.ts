import type { FastifyRequest, FastifyReply } from 'fastify'
import '@fastify/multipart' // augment FastifyRequest with .file() method
import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { uploadToStorage } from '../../lib/r2-storage'

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5MB

export async function uploadImage(request: FastifyRequest, reply: FastifyReply) {
  try {
    const data = await request.file()

    if (!data) {
      return reply.code(400).send({
        success: false,
        message: 'Tidak ada file yang diupload',
      })
    }

    // Validasi MIME type
    if (!ALLOWED_MIME.includes(data.mimetype)) {
      return reply.code(400).send({
        success: false,
        message: 'Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF',
      })
    }

    // Validasi ukuran file (cek lewat stream)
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

    // Generate nama file unik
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
