import type { FastifyReply, FastifyRequest } from 'fastify'

interface RateLimitOptions {
  /** Nama unik limiter agar hitungan antar-endpoint tidak saling bercampur */
  keyPrefix: string
  /** Jumlah maksimal request dalam satu jendela waktu */
  max: number
  /** Durasi jendela waktu dalam milidetik */
  windowMs: number
  /** Pesan error yang dikirim saat batas terlampaui */
  message: string
}

interface RateLimitEntry {
  count: number
  resetAt: number
}

/**
 * Membuat preHandler rate limiter ringan per IP berbasis memori.
 */
export function createIpRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, RateLimitEntry>()

  return async (request: FastifyRequest, reply: FastifyReply) => {
    const now = Date.now()
    const key = `${options.keyPrefix}:${request.ip || 'unknown'}`
    const current = store.get(key)

    // Bersihkan entri kedaluwarsa sesekali agar map tidak membengkak
    if (store.size > 1000) {
      for (const [entryKey, entry] of store.entries()) {
        if (now >= entry.resetAt) store.delete(entryKey)
      }
    }

    if (!current || now >= current.resetAt) {
      store.set(key, { count: 1, resetAt: now + options.windowMs })
      return
    }

    if (current.count >= options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
      reply.header('Retry-After', String(retryAfterSeconds))
      return reply.code(429).send({
        success: false,
        message: options.message,
      })
    }

    current.count += 1
  }
}
