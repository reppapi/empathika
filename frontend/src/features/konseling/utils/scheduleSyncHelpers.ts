export type NormalizedMetode = "Online" | "Offline" | "Keduanya"

/**
 * Menentukan apakah sesi/slot termasuk kategori ASESMEN.
 * Jika `tipe_jadwal` secara eksplisit "KONSULTASI", tidak dianggap asesmen meskipun nama layanan mengandung kata "asesmen".
 */
export function isAsesmenSession(item: { tipe_jadwal?: string | null; layanan?: string | null }): boolean {
  const tipe = (item.tipe_jadwal || "").toUpperCase()
  if (tipe === "ASESMEN") return true
  if (tipe === "KONSULTASI") return false
  return Boolean(item.layanan && item.layanan.toLowerCase().includes("asesmen"))
}

/**
 * Menormalkan string metode konsultasi dari backend/localStorage menjadi "Online", "Offline", atau "Keduanya".
 */
export function normalizeMetodeKonsultasi(
  metode?: string | null,
  fallback: NormalizedMetode = "Online"
): NormalizedMetode {
  if (!metode) return fallback
  const upper = metode.toUpperCase()
  if (upper.includes("KEDUANYA")) return "Keduanya"
  if (upper.includes("OFFLINE")) return "Offline"
  if (upper.includes("ONLINE")) return "Online"
  return fallback
}

/**
 * Mengecek apakah nama klien aktif pada slot berbeda dengan nama klien dari riwayat reschedule.
 */
export function isDifferentRescheduleClient(
  activeClientName?: string | null,
  rescheduledClientName?: string | null
): boolean {
  if (!activeClientName || !rescheduledClientName) return false
  if (activeClientName.trim().toLowerCase() === "tersedia") return false
  return activeClientName.trim().toLowerCase() !== rescheduledClientName.trim().toLowerCase()
}

/**
 * Menggabungkan riwayat reschedule dari database (prioritas utama lintas perangkat) dengan fallback localStorage.
 */
export function mergeRescheduleHistory<
  T extends { date?: string; waktu?: string; newDate?: string; newWaktu?: string; namaKlien?: string }
>(dbHistory?: T[] | null, localHistory?: T[] | null): T[] {
  const merged: T[] = []
  const seen = new Set<string>()

  const addItem = (item: T) => {
    if (!item?.date || !item?.waktu) return
    const key = `${item.date}|${item.waktu}|${(item.namaKlien || "").trim().toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    merged.push(item)
  }

  if (Array.isArray(dbHistory)) dbHistory.forEach(addItem)
  if (Array.isArray(localHistory)) localHistory.forEach(addItem)
  return merged
}
