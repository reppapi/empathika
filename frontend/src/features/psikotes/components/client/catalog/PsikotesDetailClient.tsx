/** Halaman detail paket psikotes (info tes, benefit, tombol mulai/beli, dan modal verifikasi kode akses). */
"use client"

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { UNIVERSAL_PAID_BENEFITS, UNIVERSAL_FREE_BENEFITS } from "@/features/psikotes/data/psikotesData";
import { psikotesService, type PaketPsikotesApiResponse } from "@/services/psikotes.service";
import {
  isDASS as checkDASS,
  isPackagePaid,
  getInstrumentTargetUsia,
} from "@/features/psikotes/utils/instrumentDetector";
import {
  clearPsikotesDetailOrigin,
  markPsikotesDetailOrigin,
} from "@/features/psikotes/utils/navigationHistory";
import {
  Check,
  FileQuestion,
  ArrowRight,
  Loader2,
  AlertCircle,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { useTenantContext } from "@/context/TenantContext";

const DEFAULT_GUIDELINES = [
  "Jawab setiap pertanyaan dengan jujur sesuai dengan dirimu. Tidak ada jawaban benar atau salah.",
  "Tidak ada batas waktu, jadi kerjakan dengan santai dan nyaman.",
  "Selesaikan tes dalam satu sesi karena progres akan hilang jika keluar.",
  "Setelah selesai, kamu akan mendapatkan laporan hasil tes.",
];

const DEFAULT_BANNER = "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=1200&q=80";

export default function PsikotesDetailClient({ params }: { params: { testId: string } }) {
  const { isBiro, slug, biroProfile } = useTenantContext();
  const [apiData, setApiData] = useState<PaketPsikotesApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Bersihkan penanda origin detail saat berada di halaman detail tes
  useEffect(() => {
    clearPsikotesDetailOrigin();
  }, [params.testId]);

  const fetchDetail = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await psikotesService.getById(params.testId);
      if (res && res.success && res.data) {
        setApiData(res.data);
      } else {
        setApiData(null);
      }
    } catch (err: any) {
      console.error("Gagal mengambil detail paket psikotes:", err);
      // Bedakan error jaringan/server mati vs 404
      const status = err?.status || err?.response?.status;
      if (status === 404) {
        setApiData(null);
      } else {
        setErrorMessage("Tidak dapat terhubung ke server backend. Silakan periksa koneksi atau coba lagi.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [params.testId]);

  const isDASSInstrument = checkDASS(apiData, params.testId);
  const isPaidPackage = Boolean(
    apiData ? isPackagePaid(apiData) : isDASSInstrument
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] flex flex-col items-center justify-center font-sans">
        <Loader2 className="w-10 h-10 animate-spin text-[#561269] mb-4" />
        <p className="text-sm text-gray-500 font-medium">Memuat detail psikotes...</p>
      </div>
    );
  }

  // Layar Error Koneksi — Jika backend mati
  if (errorMessage) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] font-sans pt-[120px] pb-12 px-4 flex flex-col items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-red-100 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <WifiOff className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Gagal Menghubungkan ke Server</h2>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            {errorMessage}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchDetail}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#561269] text-white text-xs font-bold hover:bg-[#763E8B] transition shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Lagi</span>
            </button>
            <Link
              href="/layanan/psikotes"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition shadow-sm"
            >
              Kembali
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Layar Not Found — Jika memang tidak ada paket di DB
  if (!apiData) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] font-sans pt-[120px] pb-12 px-4 flex flex-col items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-gray-100 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Paket Tidak Ditemukan</h2>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            Paket psikotes yang Anda cari tidak tersedia atau belum dipublikasikan.
          </p>
          <Link
            href="/layanan/psikotes"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#561269] text-white text-xs font-bold hover:bg-[#763E8B] transition shadow-sm"
          >
            Kembali ke Daftar Psikotes
          </Link>
        </div>
      </div>
    );
  }

  // Data Non-Kritis: gunakan fallback netral + beri console.warn di mode dev
  const bannerImage = apiData.banner_url || (() => {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[DEV WARNING][PsikotesDetail] 'banner_url' untuk paket '${params.testId}' kosong di DB.`);
    }
    return DEFAULT_BANNER;
  })();

  const deskripsiText = apiData.tentang_tes || (() => {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[DEV WARNING][PsikotesDetail] 'tentang_tes' untuk paket '${params.testId}' kosong di DB.`);
    }
    return "Asesmen ini dirancang untuk membantumu mengenali kondisi emosional dan psikologis diri secara lebih mendalam sebagai langkah awal merawat kesehatan mental.";
  })();

  const numericHarga = Number(apiData.harga ?? 0);
  const effectivePrice =
    Number.isFinite(numericHarga) && numericHarga > 0
      ? numericHarga
      : (apiData.jenis_akses === "BERBAYAR" || (!apiData && isDASSInstrument))
      ? 49000
      : 0;
  const formattedPrice = effectivePrice > 0 ? `Rp ${effectivePrice.toLocaleString("id-ID")}` : "Gratis";

  const targetUsia = apiData.target_usia?.trim() || getInstrumentTargetUsia(apiData, params.testId);

  const data = {
    title: apiData.judul || "Paket Psikotes Empathika",
    image: bannerImage,
    description: deskripsiText,
    psikoedukasi: apiData.psikoedukasi || "",
    questions: `${apiData.jumlah_soal ?? apiData.soal_psikotes?.length ?? 0} Pertanyaan`,
    targetUsia,
    price: effectivePrice,
    formattedPrice,
    guidelines: DEFAULT_GUIDELINES,
    freeBenefits: UNIVERSAL_FREE_BENEFITS,
    paidBenefits: UNIVERSAL_PAID_BENEFITS,
    paidPackageName: "Laporan Hasil Psikotes Lengkap (PDF)",
  };

  return (
    <div className="w-full font-sans bg-[#f8f9fa] pt-24 sm:pt-28 pb-24">
      {/* MAIN CONTENT AREA — Banner 16:9 di Tengah */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="relative w-full aspect-[16/9] rounded-3xl overflow-hidden shadow-sm border border-gray-100 bg-white">
            <Image
              src={data.image}
              alt={data.title}
              fill
              className="object-cover"
              priority
              unoptimized
            />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
          
          {/* Left Column: Title, Description & Guidelines */}
          <div className="w-full lg:w-2/3">
            <div className={`bg-white rounded-[2.5rem] p-6 sm:p-10 md:p-12 shadow-sm border border-gray-100 flex flex-col ${isPaidPackage ? "gap-5" : "gap-8"}`}>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight leading-tight mb-3">
                  {data.title}
                </h1>
                {data.targetUsia && (
                  <p className={`text-xs sm:text-sm text-gray-500 font-medium ${!isPaidPackage ? "mb-3.5" : ""}`}>
                    Rentang usia: <span className="text-gray-800 font-semibold">{data.targetUsia}</span>
                  </p>
                )}
                {!isPaidPackage && (
                  <p className="text-gray-600 text-sm sm:text-base leading-relaxed font-normal text-justify">
                    {data.description}
                  </p>
                )}
              </div>

              {/* Guidelines (Gratis Online) atau Tentang Tes / Psikoedukasi (Berbayar Offline) */}
              {isPaidPackage ? (
                (() => {
                  const rawText = (data.description || data.psikoedukasi || "").trim();
                  const hasMarkdown = /^#{1,2}\s/m.test(rawText);
                  if (rawText && hasMarkdown) {
                    const lines = rawText.split(/\r?\n/);
                    const blocks: Array<
                      | { type: "h1"; text: string }
                      | { type: "sub"; text: string }
                      | { type: "p"; text: string }
                      | { type: "ul"; items: string[] }
                    > = [];
                    let bulletBuffer: string[] = [];
                    const flushBullets = () => {
                      if (bulletBuffer.length > 0) {
                        blocks.push({ type: "ul", items: [...bulletBuffer] });
                        bulletBuffer = [];
                      }
                    };
                    for (const line of lines) {
                      const t = line.trim();
                      if (!t) {
                        flushBullets();
                        continue;
                      }
                      if (t.startsWith("# ")) {
                        flushBullets();
                        blocks.push({ type: "h1", text: t.slice(2).trim() });
                      } else if (t.startsWith("## ")) {
                        flushBullets();
                        blocks.push({ type: "sub", text: t.slice(3).trim() });
                      } else if (t.startsWith("- ")) {
                        bulletBuffer.push(t.slice(2).trim());
                      } else {
                        flushBullets();
                        blocks.push({ type: "p", text: t });
                      }
                    }
                    flushBullets();

                    return (
                      <div className="space-y-4">
                        <div className="space-y-3 text-gray-600 text-sm sm:text-base leading-relaxed font-normal text-justify">
                          {blocks.map((blk, i) => {
                            if (blk.type === "h1") {
                              return (
                                <h2
                                  key={i}
                                  className={`text-lg sm:text-xl font-bold text-gray-900 tracking-tight ${
                                    i > 0 ? "pt-4 border-t border-gray-100" : ""
                                  }`}
                                >
                                  {blk.text}
                                </h2>
                              );
                            }
                            if (blk.type === "sub") {
                              return (
                                <h3
                                  key={i}
                                  className={`font-bold text-gray-900 text-base sm:text-lg ${
                                    i > 0 && blocks[i - 1]?.type !== "h1" ? "pt-2" : ""
                                  }`}
                                >
                                  {blk.text}
                                </h3>
                              );
                            }
                            if (blk.type === "ul") {
                              return (
                                <ul key={i} className="list-disc pl-5 space-y-1.5 text-gray-600">
                                  {blk.items.map((it, idx) => (
                                    <li key={idx}>{it}</li>
                                  ))}
                                </ul>
                              );
                            }
                            return <p key={i}>{blk.text}</p>;
                          })}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3 text-gray-600 text-sm sm:text-base leading-relaxed font-normal">
                      <p>{rawText}</p>
                    </div>
                  );
                })()
              ) : (
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3.5 flex items-center gap-2 tracking-tight">
                    <svg className="w-5 h-5 text-[#d97706]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    Panduan Pengisian
                  </h2>
                  <div className="bg-amber-50/60 rounded-2xl p-5 sm:p-6 border border-amber-100 shadow-xs">
                    <ul className="space-y-3">
                      {data.guidelines.map((guide, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center font-bold text-[#d97706] shadow-xs shrink-0 text-xs border border-amber-200/50 mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="text-gray-700 leading-relaxed text-sm font-normal">{guide}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 pt-3.5 border-t border-amber-200/50">
                      <p className="text-gray-600 text-xs sm:text-sm font-medium leading-relaxed text-center">
                        Selamat mengerjakan! Semoga tes ini membantu kamu lebih mengenal kondisi emosionalmu.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Sticky Sidebar with Interactive CTA */}
          <div className="lg:w-1/3 w-full lg:sticky lg:top-24 lg:self-start">
            <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-lg border border-gray-100 flex flex-col gap-6">
              
              {/* Info Spesifikasi Tes: Jumlah Soal */}
              <div className="flex items-center gap-3 bg-[#f8f9fa] p-3.5 rounded-2xl border border-gray-100">
                <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center text-[#561269] shadow-xs shrink-0">
                  <FileQuestion className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-400 font-medium">
                    {isPaidPackage ? "Metode Pelaksanaan" : "Jumlah Soal"}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-gray-900 leading-tight truncate">
                    {isPaidPackage ? "Tatap Muka (Offline)" : data.questions}
                  </p>
                </div>
              </div>

              {/* Detail Plan Berbayar (Offline / Psikoedukasi) atau Gratis */}
              {isPaidPackage ? (
                /* Detail Plan Berbayar — Clean Price & Link Hubungi Admin */
                <div className="flex flex-col gap-5 p-5 rounded-2xl bg-white border border-gray-200/80">
                  <div>
                    <span className="text-[11px] text-gray-400 font-medium block">Biaya Layanan</span>
                    <div className="flex items-baseline gap-1.5 pt-1">
                      <span className="text-3xl font-extrabold text-[#561269] tracking-tight">
                        {data.formattedPrice}
                      </span>
                      <span className="text-xs text-gray-400 font-medium">/ sesi</span>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-gray-100 pt-3.5 text-xs text-gray-700">
                    <p className="font-bold text-gray-900">Informasi &amp; fasilitas layanan:</p>
                    {data.paidBenefits.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#561269] shrink-0 mt-0.5" />
                        <span className="leading-snug">{item}</span>
                      </div>
                    ))}
                  </div>

                  {/* Link CTA tanpa badge tombol */}
                  <div className="border-t border-gray-100 pt-4">
                    <a
                      href={`https://wa.me/6287878785498?text=${encodeURIComponent(
                        isBiro
                          ? `Halo Admin Empathika, saya tertarik dengan "${data.title}" (Asal Biro: ${biroProfile?.nama_biro || slug}). Mohon informasi jadwal dan pendaftarannya ya.`
                          : `Halo Admin Empathika, saya tertarik dengan "${data.title}" (Empathika Pusat). Mohon informasi jadwal dan pendaftarannya ya.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#561269] hover:text-[#763E8B] underline underline-offset-4 transition"
                    >
                      <span>Tertarik dengan tes ini? Hubungi lewat Admin</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </a>
                  </div>
                </div>
              ) : (
                /* Detail Plan Gratis */
                <div className="flex flex-col gap-5 p-5 rounded-2xl bg-emerald-50/40 border border-emerald-100">
                  <div>
                    <span className="text-[11px] text-gray-500 block">Biaya Pengerjaan</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-extrabold text-emerald-700 tracking-tight">
                        Rp 0
                      </span>
                      <span className="text-xs text-emerald-600 font-bold uppercase">Gratis</span>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-emerald-100 pt-3 text-xs text-gray-700">
                    <p className="font-bold text-gray-900">Fitur akses gratis:</p>
                    {data.freeBenefits.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="leading-snug">{item}</span>
                      </div>
                    ))}
                  </div>

                  {/* CTA Button Gratis */}
                  <Link 
                    href={`/psikotes/${params.testId}/mulai`}
                    onClick={() => markPsikotesDetailOrigin(params.testId)}
                    className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-sm sm:text-base transition-all duration-200 shadow-md hover:shadow-lg active:scale-98 cursor-pointer"
                  >
                    <span>Mulai Tes Gratis</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
              
            </div>
          </div>

        </div>
      </section>
    </div>
  );
}
