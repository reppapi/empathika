import fp from "fastify-plugin"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
})

function isTransientConnectionError(err: unknown): boolean {
  const e = err as { code?: string; errorCode?: string; message?: string } | null
  if (!e) return false
  if (e.code === "P1017" || e.errorCode === "P1017") return true
  const msg = String(e.message || "")
  return (
    msg.includes("Server has closed the connection") ||
    msg.includes("Connection reset") ||
    msg.includes("Connection terminated unexpectedly")
  )
}

// Auto-reconnect 1x jika Supabase pooler menutup koneksi idle (P1017 / Server has closed the connection)
prisma.$use(async (params, next) => {
  try {
    return await next(params)
  } catch (err) {
    if (!params.runInTransaction && isTransientConnectionError(err)) {
      await prisma.$disconnect().catch(() => {})
      await new Promise((r) => setTimeout(r, 150))
      await prisma.$connect().catch(() => {})
      return next(params)
    }
    throw err
  }
})

export default fp(async (fastify) => {
  fastify.decorate("prisma", prisma)

  fastify.addHook("onClose", async (server) => {
    await server.prisma.$disconnect()
  })

  // Lakukan warm-up koneksi di background agar tidak memicu FST_ERR_PLUGIN_TIMEOUT (10s)
  // saat DNS pooler Supabase lambat merespons. Prisma tetap otomatis connect saat query pertama.
  void (async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await prisma.$connect()
        fastify.log.info(`[Prisma] Terhubung ke database (percobaan ke-${attempt})`)
        return
      } catch (err: any) {
        fastify.log.warn(`[Prisma] Gagal koneksi (percobaan ke-${attempt}/3): ${err?.message || err}`)
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 2000))
        }
      }
    }
    fastify.log.error("[Prisma] Tidak dapat terhubung ke database setelah 3 percobaan.")
  })()
})

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient
  }
}
