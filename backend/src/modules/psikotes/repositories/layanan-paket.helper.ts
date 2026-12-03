/** Helper bersama untuk me-resolve Layanan Asesmen ke PaketPsikotes berbayar terkait */
import type { PrismaClient } from '@prisma/client'

export interface AsesmenOnlineMeta {
  is_asesmen_online: boolean
  id_layanan_asesmen: string
  nama_layanan_asesmen: string
  online_price: number
}

export async function resolvePaketForAsesmenLayanan(
  db: Pick<PrismaClient, 'layanan' | 'paketPsikotes'>,
  layananIdOrName: string,
  options?: {
    allowDraft?: boolean
    matchByName?: boolean
    include?: Record<string, any>
    fallbackToLatest?: boolean
  }
): Promise<{
  paket: any | null
  asesmenOnlineMeta: AsesmenOnlineMeta | null
}> {
  const raw = (layananIdOrName || '').trim()
  if (!raw) return { paket: null, asesmenOnlineMeta: null }

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw)
  if (!isUuid && !options?.matchByName) {
    return { paket: null, asesmenOnlineMeta: null }
  }

  const matchedLayanan = await db.layanan
    .findFirst({
      where: isUuid ? { id: raw } : { nama: { equals: raw, mode: 'insensitive' } },
    })
    .catch(() => null)

  if (!matchedLayanan) {
    return { paket: null, asesmenOnlineMeta: null }
  }

  const t = (matchedLayanan.tarif_tenaga_ahli as any) || {}
  const linkedPaketId = t?.id_paket_psikotes || t?.asesmen?.id_paket_psikotes || null
  const rawOnlinePrice =
    Number(t?.asesmen?.online ?? t?.online ?? matchedLayanan.harga_weekday ?? 0) || 0

  const asesmenOnlineMeta: AsesmenOnlineMeta = {
    is_asesmen_online: true,
    id_layanan_asesmen: matchedLayanan.id,
    nama_layanan_asesmen: matchedLayanan.nama,
    online_price: rawOnlinePrice,
  }

  const statusFilter = options?.allowDraft
    ? {}
    : { status: { in: ['PUBLISHED', 'published', 'AKTIF', 'aktif'] } }

  let paket: any = null

  if (linkedPaketId) {
    paket = await db.paketPsikotes.findFirst({
      where: {
        id: String(linkedPaketId),
        ...statusFilter,
      },
      ...(options?.include ? { include: options.include } : {}),
    })
  }

  if (!paket) {
    paket = await db.paketPsikotes.findFirst({
      where: {
        jenis_akses: 'BERBAYAR',
        ...statusFilter,
        OR: [
          { judul: { equals: matchedLayanan.nama, mode: 'insensitive' } },
          { judul: { contains: matchedLayanan.nama, mode: 'insensitive' } },
        ],
      },
      ...(options?.include ? { include: options.include } : {}),
    })
  }

  if (!paket && options?.fallbackToLatest !== false) {
    paket = await db.paketPsikotes.findFirst({
      where: {
        jenis_akses: 'BERBAYAR',
        ...statusFilter,
      },
      orderBy: { createdAt: 'desc' },
      ...(options?.include ? { include: options.include } : {}),
    })
  }

  return { paket, asesmenOnlineMeta }
}

