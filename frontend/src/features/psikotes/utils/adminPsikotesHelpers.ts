import type { AdminPsikotesPeserta } from "../types/adminPsikotes";

/**
 * Menentukan apakah paket psikotes/asesmen memerlukan review manual psikolog
 * (MCIM/MCMI, DASS-42, CHOCI-R/OCD, atau ditandai perlu_review_psikolog).
 */
export function isReviewRequiredPaket(
  paketName?: string | null,
  perluReviewFlag?: boolean
): boolean {
  const lower = (paketName || "").toLowerCase();
  return Boolean(
    perluReviewFlag ||
      lower.includes("mcmi") ||
      lower.includes("pola klinis") ||
      lower.includes("multiaxial") ||
      lower.includes("dass") ||
      lower.includes("depresi, kecemasan, dan stres") ||
      lower.includes("choci") ||
      lower.includes("ocd")
  );
}

export interface PesertaBaseSummary {
  total_peserta: number;
  total_gratis: number;
  total_berbayar: number;
  total_selesai: number;
  total_menunggu_review?: number;
}

/**
 * Menghitung ringkasan antrean review dan pengiriman WA peserta Psikotes / Asesmen.
 */
export function buildPesertaReviewSummary(
  items: AdminPsikotesPeserta[],
  options?: { isAsesmen?: boolean; baseSummary?: PesertaBaseSummary }
) {
  const isAsesmen = Boolean(options?.isAsesmen);
  let belumDitugaskan = 0;
  let sedangDitinjau = 0;
  let belumKirimWa = 0;

  for (const p of items) {
    const isNeedReview = isAsesmen
      ? true
      : isReviewRequiredPaket(p.paket, p.perlu_review_psikolog);
    const isMenungguReview =
      isNeedReview &&
      (p.status === "Menunggu Review" || p.status_pengerjaan === "MENUNGGU_REVIEW");
    const isSelesai =
      !isMenungguReview &&
      (p.status === "Selesai" || p.status_pengerjaan === "SELESAI" || Boolean(p.hasil));

    if (isMenungguReview) {
      if (p.id_psikolog || p.psikolog) {
        sedangDitinjau++;
      } else {
        belumDitugaskan++;
      }
    } else if (isSelesai && !p.is_wa_sent && !p.wa_sent_at) {
      belumKirimWa++;
    }
  }

  const base: PesertaBaseSummary = options?.baseSummary ?? {
    total_peserta: items.length,
    total_gratis: 0,
    total_berbayar: items.length,
    total_selesai: items.filter(
      (p) => p.status === "Selesai" || p.status_pengerjaan === "SELESAI"
    ).length,
  };

  return {
    ...base,
    total_menunggu_review: belumDitugaskan + sedangDitinjau,
    total_belum_ditugaskan: belumDitugaskan,
    total_sedang_ditinjau: sedangDitinjau,
    total_belum_kirim_wa: belumKirimWa,
  };
}

