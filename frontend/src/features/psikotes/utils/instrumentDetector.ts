/**
 * Utilitas Terpusat Deteksi Instrumen Psikotes & Status Akses
 *
 * Mencegah kesalahan heuristik substring judul (seperti kata umum "stres" atau "anak")
 * dengan memprioritaskan kode unik alat ukur (`alat_ukur.kode`) dan status akses dari database.
 */

export type InstrumentCode =
  | "CATS"
  | "CDI"
  | "PBQ"
  | "RCMAS"
  | "CHOCI"
  | "IGDS"
  | "DASS"
  | "PHQ"
  | "GAD"
  | "MCMI"
  | "MACI"
  | "MACI2"
  | "MPACI"
  | "UNKNOWN";

export interface DetectablePackage {
  id?: string;
  judul?: string | null;
  alat_ukur?: {
    id?: string;
    kode?: string | null;
    nama?: string | null;
  } | null;
}

/**
 * Mendeteksi kode instrumen secara deterministik.
 * Urutan prioritas:
 * 1. `alat_ukur.kode` (Master code dari database)
 * 2. Kata kunci spesifik dalam kurung atau akronim judul
 * 3. Fallback parameter ID / URL slug jika data API belum termuat
 */
export function getInstrumentCode(
  data?: DetectablePackage | null,
  fallbackIdOrSlug?: string
): InstrumentCode {
  const kode = (data?.alat_ukur?.kode || "").toUpperCase().trim();

  // 1. Prioritas Utama: Master Kode Alat Ukur di DB
  if (kode.includes("CATS")) return "CATS";
  if (kode.includes("CDI")) return "CDI";
  if (kode.includes("PBQ")) return "PBQ";
  if (kode.includes("RCMAS")) return "RCMAS";
  if (kode.includes("CHOCI")) return "CHOCI";
  if (kode.includes("IGDS")) return "IGDS";
  if (kode.includes("DASS")) return "DASS";
  if (kode.includes("PHQ")) return "PHQ";
  if (kode.includes("GAD")) return "GAD";
  if (kode.includes("M-PACI") || kode.includes("MPACI")) return "MPACI";
  if (kode.includes("MACI-II") || kode.includes("MACI-2") || kode.includes("MACI2")) return "MACI2";
  if (kode.includes("MACI")) return "MACI";
  if (kode.includes("MCMI")) return "MCMI";

  // 2. Prioritas Kedua: Akronim Spesifik pada Judul
  const j = (data?.judul || "").toUpperCase();
  if (j.includes("(M-PACI") || j.includes("M-PACI") || j.includes("MPACI")) return "MPACI";
  if (j.includes("(MACI-II") || j.includes("MACI-II") || j.includes("MACI-2") || j.includes("MACI 2")) return "MACI2";
  if (j.includes("(MACI") || j.includes(" MACI")) return "MACI";
  if (j.includes("(MCMI") || j.includes("MCMI-IV") || j.includes("MCMI") || j.includes("MILLON") || j.includes("MULTIAXIAL") || j.includes("POLA KLINIS") || j.includes("KEPRIBADIAN DAN POLA KLINIS")) return "MCMI";
  if (j.includes("(CATS)") || j.includes(" CATS") || j.includes("TRAUMA SCREEN") || j.includes("PENGALAMAN TRAUMATIS") || j.includes("PASCATRAUMA")) return "CATS";
  if (j.includes("(CDI)") || j.includes(" CDI") || j.includes("CHILDREN'S DEPRESSION") || j.includes("DEPRESI ANAK")) return "CDI";
  if (j.includes("(PBQ)") || j.includes(" PBQ") || j.includes("POLA KEYAKINAN KEPRIBADIAN") || j.includes("KEYAKINAN DAN POLA KEPRIBADIAN")) return "PBQ";
  if (j.includes("(RCMAS)") || j.includes(" RCMAS") || (j.includes("KECEMASAN ANAK") && !j.includes("CATS"))) return "RCMAS";
  if (j.includes("(CHOCI") || j.includes("CHOCI-R") || j.includes("CHOCI") || j.includes("OBSESI & KOMPULSI") || j.includes("GEJALA OBSESI") || j.includes("GEJALA OCD") || j.includes("OCD ANAK")) return "CHOCI";
  if (j.includes("(IGDS") || j.includes("IGDS9") || j.includes("BERMAIN GAME") || j.includes("KEBIASAAN BERMAIN GAME") || j.includes("GAMING")) return "IGDS";
  if (j.includes("DASS-42") || j.includes("DASS42") || (j.includes("DEPRESI") && j.includes("KECEMASAN") && j.includes("STRES"))) return "DASS";
  if (j.includes("(PHQ-9)") || j.includes("PHQ-9") || j === "TES DEPRESI" || (j.includes("SKRINING GEJALA DEPRESI AWAL") && !j.includes("CDI"))) return "PHQ";
  if (j.includes("(GAD-7)") || j.includes("GAD-7") || j === "TES KECEMASAN" || j.includes("ANXIETY TEST") || (j.includes("TINGKAT KECEMASANMU") && !j.includes("RCMAS"))) return "GAD";

  // 3. Prioritas Ketiga: Fallback ID / Slug URL
  const slug = (fallbackIdOrSlug || "").toUpperCase();
  if (slug.includes("CATS")) return "CATS";
  if (slug.includes("CDI")) return "CDI";
  if (slug.includes("PBQ")) return "PBQ";
  if (slug.includes("RCMAS")) return "RCMAS";
  if (slug.includes("CHOCI")) return "CHOCI";
  if (slug.includes("IGDS") || slug.includes("GAMING")) return "IGDS";
  if (slug.includes("DASS")) return "DASS";
  if (slug.includes("PHQ")) return "PHQ";
  if (slug.includes("GAD")) return "GAD";
  if (slug.includes("MCMI")) return "MCMI";

  return "UNKNOWN";
}

/**
 * Boolean Helper Fungsi Per Alat Ukur
 */
export function isCATS(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "CATS";
}

export function isCDI(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "CDI";
}

export function isPBQ(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "PBQ";
}

export function isRCMAS(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "RCMAS";
}

export function isCHOCI(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "CHOCI";
}

export function isIGDS(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "IGDS";
}

export function isDASS(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "DASS";
}

export function isPHQ(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "PHQ";
}

export function isGAD(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "GAD";
}

export function isMCMI(data?: DetectablePackage | null, fallbackId?: string): boolean {
  return getInstrumentCode(data, fallbackId) === "MCMI";
}

/**
 * Target Rentang Usia Baku Sesuai Materi Handout & Manual Resmi Alat Ukur
 */
export function getInstrumentTargetUsia(
  data?: DetectablePackage | null,
  fallbackId?: string
): string {
  const code = getInstrumentCode(data, fallbackId);
  switch (code) {
    case "CATS":
      return "7–17 tahun";
    case "CDI":
      return "7–19 tahun";
    case "RCMAS":
      return "6–19 tahun";
    case "CHOCI":
      return "7–17 tahun";
    case "DASS":
      return "13 tahun ke atas";
    case "IGDS":
      return "Anak-anak hingga dewasa";
    case "PHQ":
      return "18 tahun ke atas";
    case "GAD":
      return "18 tahun ke atas";
    case "MCMI":
      return "18 tahun ke atas";
    case "MACI":
      return "13–19 tahun";
    case "MACI2":
      return "13–18 tahun";
    case "MPACI":
      return "9–12 tahun";
    case "PBQ":
      return "Tidak dicantumkan dalam handout";
    default: {
      const backendUsia =
        (data?.alat_ukur as any)?.targetUsia ||
        (data?.alat_ukur as any)?.targetResponden;
      if (backendUsia && typeof backendUsia === "string" && backendUsia.trim()) {
        return backendUsia.replace(/[()]/g, "").trim();
      }
      return "Remaja dan dewasa";
    }
  }
}

/**
 * Pengecekan Mutlak Status Paket Berbayar:
 * Berpegang teguh pada database `jenis_akses` dan `harga`.
 * Tidak boleh ditebak dari nama atau instrumen.
 */
export function isPackagePaid(data?: {
  jenis_akses?: string | null;
  harga?: number | string | null;
} | null): boolean {
  if (!data) return false;
  if (data.jenis_akses === "GRATIS") return false;
  if (data.jenis_akses === "BERBAYAR") return true;
  const num = typeof data.harga === "number" ? data.harga : Number(data.harga || 0);
  return num > 0;
}

