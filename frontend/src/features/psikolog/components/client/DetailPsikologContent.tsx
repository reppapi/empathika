'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTenant } from '@/hooks/useTenant';
import HeroStarryOverlay from '@/components/shared/HeroStarryOverlay';
import { DetailPsikologUI } from '../../data/detailDummy';

interface DetailContentProps {
  psikolog: DetailPsikologUI;
}

export function DetailPsikologContent({ psikolog }: DetailContentProps) {
  const { isBiro, withBiro } = useTenant();
  const searchParams = useSearchParams();
  const qLayanan = searchParams?.get('layanan');
  const resolvedLayanan = qLayanan && !qLayanan.toLowerCase().includes("asesmen") ? qLayanan : "Konsultasi Individu";
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [showAllReviewsModal, setShowAllReviewsModal] = useState(false);
  const initial = psikolog.nama_gelar ? psikolog.nama_gelar.charAt(0) : 'P';

  // Deteksi kategori profesi adaptif (peer-konselor, konselor, psikolog)
  const categoryVal = (psikolog.category || '').toLowerCase();
  const specVal = (psikolog.spesialisasi?.nama || '').toLowerCase();
  const anyPsikolog = psikolog as any;
  const rawCat = (
    categoryVal ||
    (typeof anyPsikolog.kategori === 'string' ? anyPsikolog.kategori : anyPsikolog.kategori?.nama) ||
    specVal
  ).toLowerCase();

  const isPeer = rawCat.includes('peer') || categoryVal === 'peer-konselor';
  const isKonselor = !isPeer && (rawCat.includes('konselor') || categoryVal === 'konselor');

  const titleHeader = isPeer
    ? 'Peer Konselor kami'
    : isKonselor
      ? 'Konselor kami'
      : 'Psikolog kami';

  const peran = psikolog.spesialisasi?.nama || (isPeer ? 'Peer Konselor' : isKonselor ? 'Konselor' : 'Psikolog');

  return (
    <main className="min-h-screen bg-white pb-0 w-full overflow-hidden">
      {/* 1. Curved Purple Hero Banner (Menyatu langsung dari top 0px ke bawah arch) */}
      <div className="w-full overflow-hidden">
        <div 
          className="curved-hero-banner relative w-full pt-28 sm:pt-32 pb-16 sm:pb-20 bg-gradient-to-b from-[#8B3A9C] via-[#651877] to-[#400B4D] shadow-md text-center px-4 sm:px-6 lg:px-8 transition-all duration-300 [border-bottom-left-radius:50%_60px] [border-bottom-right-radius:50%_60px] sm:[border-bottom-left-radius:50%_80px] sm:[border-bottom-right-radius:50%_80px] lg:[border-bottom-left-radius:50%_120px] lg:[border-bottom-right-radius:50%_120px] overflow-hidden"
          style={
            isBiro
              ? {
                  backgroundImage: `linear-gradient(to bottom, color-mix(in srgb, var(--biro-theme-color, #561269) 82%, white) 0%, var(--biro-theme-color, #561269) 50%, color-mix(in srgb, var(--biro-theme-color, #561269) 55%, black) 100%)`,
                }
              : undefined
          }
        >
          <HeroStarryOverlay />
          <div className="relative z-10 max-w-4xl mx-auto overflow-hidden">
            <h1 
              key={titleHeader}
              className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-wide drop-shadow-sm leading-tight transition-all duration-500 ease-out animate-fade-in"
            >
              {titleHeader}
            </h1>
            <p className={`mt-2 ${isBiro ? "text-white/80" : "text-purple-200"} text-xs sm:text-sm lg:text-base max-w-xl mx-auto font-light transition-all duration-500 ease-out`}>
              Kenali lebih dekat profesional yang akan mendampingi perjalanan kesehatan mental Anda.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Main Content Container (Full-width fluid di Web Desktop, Adaptif & Lega) */}
      <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-8 md:px-12 lg:px-16 mt-8 sm:mt-10 space-y-10 sm:space-y-12">
        {/* Header Profil & Video Intro di Bagian Atas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Kolom Kiri: Foto Profil & Info Pokok */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 text-center sm:text-left">
            {/* Avatar Foto Bundar */}
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-full overflow-hidden shrink-0 bg-[#D4B2E8] flex items-center justify-center shadow-inner border-2 border-purple-100">
              {psikolog.foto ? (
                <Image
                  src={psikolog.foto}
                  alt={psikolog.nama_gelar}
                  fill
                  sizes="(max-width: 768px) 144px, 176px"
                  className="object-cover"
                  priority
                />
              ) : (
                <span className="text-[#561269] font-bold text-4xl select-none">
                  {initial}
                </span>
              )}
            </div>

            {/* Nama, Status, Sesi, dan Quote di Samping Foto */}
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-block px-3 py-1 text-xs font-semibold text-[#561269] bg-purple-100 rounded-full">
                  {peran}
                </span>
                {psikolog.instagram && (
                  <span className="inline-block px-3 py-1 text-xs font-medium text-purple-700 bg-purple-50 rounded-full border border-purple-200">
                    {psikolog.instagram}
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#561269] tracking-tight leading-snug">
                {psikolog.nama_gelar}
              </h2>
              
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs sm:text-sm text-gray-600">
                <p>
                  Jumlah sesi: <span className="font-semibold text-gray-900">{psikolog.jumlah_sesi} Sesi</span>
                </p>
                {psikolog.category === "psikolog" && psikolog.no_str && (
                  <>
                    <span className="hidden sm:inline text-gray-300">•</span>
                    <p>
                      No. STR: <span className="font-semibold text-[#561269] font-mono">{psikolog.no_str}</span>
                    </p>
                  </>
                )}
                {psikolog.category === "psikolog" && psikolog.no_sipp && (
                  <>
                    <span className="hidden sm:inline text-gray-300">•</span>
                    <p>
                      No. SIPP: <span className="font-semibold text-[#561269] font-mono">{psikolog.no_sipp}</span>
                    </p>
                  </>
                )}
              </div>

              {/* Quote / Prinsip Singkat Diri */}
              {psikolog.quote && psikolog.quote.trim() ? (
                <div className="mt-3 bg-[#FAF5FD] border-l-4 border-[#561269] p-3.5 sm:p-4 rounded-r-2xl text-left shadow-2xs">
                  <p className="text-gray-800 text-xs sm:text-sm md:text-base italic leading-relaxed">
                    &ldquo;{psikolog.quote.replace(/^["“”']+|["“”']+$/g, "")}&rdquo;
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Kolom Kanan: Video Perkenalan Diri (Video Greeting / Intro) */}
          <div className="lg:col-span-5 w-full">
            <div className="relative rounded-3xl overflow-hidden shadow-lg border border-purple-100 bg-[#3B074B] aspect-video flex items-center justify-center group">
              {isPlayingVideo && psikolog.videoIntroUrl ? (
                <video
                  src={psikolog.videoIntroUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-cover"
                >
                  Browser Anda tidak mendukung tag video.
                </video>
              ) : (
                <>
                  {/* Thumbnail Video */}
                  {psikolog.videoThumbnail || psikolog.foto ? (
                    <Image
                      src={psikolog.videoThumbnail || psikolog.foto!}
                      alt="Thumbnail Video Perkenalan"
                      fill
                      className="object-cover opacity-60 group-hover:opacity-75 group-hover:scale-105 transition-all duration-300"
                    />
                  ) : null}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                  {/* Badge Video Intro */}
                  <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-black/50 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-medium">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span>Video Perkenalan</span>
                  </div>

                  {/* Durasi */}
                  {psikolog.videoDuration && (
                    <div className="absolute bottom-4 right-4 z-10 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md text-white text-[11px] font-mono">
                      {psikolog.videoDuration}
                    </div>
                  )}

                  {/* Tombol Play Interaktif */}
                  {psikolog.videoIntroUrl ? (
                    <button
                      type="button"
                      onClick={() => setIsPlayingVideo(true)}
                      className="relative z-10 flex items-center gap-3 bg-white/90 hover:bg-white text-[#561269] px-6 py-3 rounded-full font-bold text-sm sm:text-base shadow-2xl hover:scale-105 transition-all duration-200"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#561269] text-white flex items-center justify-center pl-0.5">
                        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                      <span>Tonton Video Perkenalan</span>
                    </button>
                  ) : (
                    <div className="relative z-10 text-center p-4 text-white">
                      <p className="text-xs sm:text-sm font-semibold">Video Perkenalan Belum Tersedia</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

        </div>

        {/* Garis Horizontal Tipis */}
        <hr className="border-gray-200" />

        {/* 3. PROFIL PSIKOLOG / PRAKATA DIRI */}
        <section className="space-y-3">
          <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#561269] uppercase tracking-wider">
            PERKENALAN PROFIL
          </h3>
          <div className="space-y-4 text-gray-800 text-sm sm:text-base md:text-lg leading-relaxed max-w-5xl">
            {psikolog.profilLengkap && psikolog.profilLengkap.length > 0 ? (
              psikolog.profilLengkap.map((paragraf: string, idx: number) => (
                <p key={idx} className="whitespace-pre-wrap">{paragraf}</p>
              ))
            ) : psikolog.bio && psikolog.bio.trim() ? (
              psikolog.bio
                .split(/\r?\n+/)
                .filter(Boolean)
                .map((paragraf: string, idx: number) => (
                  <p key={idx} className="whitespace-pre-wrap">{paragraf}</p>
                ))
            ) : (
              <p className="whitespace-pre-line text-gray-400 italic">Deskripsi profil belum dicantumkan.</p>
            )}
          </div>

          {/* Pendidikan & Lisensi */}
          <div className="pt-2 space-y-2">
            {psikolog.pendidikan && (
              <div className="text-sm sm:text-base text-gray-600 font-semibold">
                <span>Pendidikan / Institusi:</span>
                <div className="font-normal text-gray-800 whitespace-pre-wrap leading-relaxed mt-1">
                  {Array.isArray(psikolog.pendidikan)
                    ? psikolog.pendidikan.join('\n')
                    : psikolog.pendidikan}
                </div>
              </div>
            )}
            {psikolog.category === "psikolog" && (psikolog.no_str || psikolog.no_sipp) && (
              <p className="text-sm sm:text-base text-gray-600 font-semibold">
                Nomor Izin Praktik:{' '}
                <span className="font-normal text-gray-800">
                  {psikolog.no_str && `STR: ${psikolog.no_str}`}
                  {psikolog.no_str && psikolog.no_sipp && ' | '}
                  {psikolog.no_sipp && `SIPP: ${psikolog.no_sipp}`}
                </span>
              </p>
            )}
          </div>
        </section>

        {/* 4. KEAHLIAN PSIKOLOG (Area of Expertise) */}
        <section className="space-y-3 pt-2">
          <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#561269] uppercase tracking-wider">
            KEAHLIAN
          </h3>
          <div className="flex flex-wrap gap-2.5 pt-1 max-w-5xl">
            {psikolog.keahlian && psikolog.keahlian.length > 0 ? (
              psikolog.keahlian.map((item: string, idx: number) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-4 py-2 rounded-xl bg-gray-50 text-gray-800 text-sm font-medium border border-gray-200/80 shadow-2xs hover:bg-purple-50/60 hover:border-purple-200 transition-colors"
                >
                  {item}
                </span>
              ))
            ) : (
              <p className="text-gray-500 text-sm">Informasi keahlian belum tersedia.</p>
            )}
          </div>
        </section>

        {/* 5. JADWAL ASSOCIATE / PRAKTEK */}
        {((psikolog.jadwalAssociate && psikolog.jadwalAssociate.length > 0) || (psikolog.jadwalTersedia && psikolog.jadwalTersedia.length > 0)) ? (
          <section className="space-y-3 pt-2">
            <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#561269] uppercase tracking-wider">
              JADWAL PRAKTEK
            </h3>
            
            {/* Tampilan Flat 4 Slot Saja, tidak bisa diklik */}
            <div className="flex flex-wrap gap-3">
              {(psikolog.jadwalAssociate && psikolog.jadwalAssociate.length > 0
                ? psikolog.jadwalAssociate.slice(0, 4)
                : psikolog.jadwalTersedia?.slice(0, 4)
              )?.map((jadwal: { waktu: string }, idx: number) => (
                <div 
                  key={idx}
                  className="bg-[#FAF5FD] border border-purple-200/80 px-4 py-2 rounded-2xl text-xs sm:text-sm font-medium text-gray-800 select-none shadow-2xs"
                >
                  {jadwal.waktu}
                </div>
              ))}
            </div>

            <p className="text-xs text-gray-500 font-normal leading-relaxed pt-1">
              *Jadwal di atas adalah perkiraan sesi terdekat. Kamu juga bisa bebas melihat kalender ketersediaan tanggal & jam secara lengkap pada tahap pemesanan, tanpa harus langsung melakukan pembayaran.
            </p>
          </section>
        ) : (
          <section className="space-y-3 pt-2">
            <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#561269] uppercase tracking-wider">
              JADWAL PRAKTEK
            </h3>
            <p className="text-gray-500 text-sm italic">
              Saat ini belum ada jadwal ketersediaan yang dibuka. Silakan cek berkala atau hubungi admin untuk info sesi terdekat.
            </p>
          </section>
        )}

        {/* 6. ULASAN DAN RATING (TESTIMONI KLIEN) */}
        {psikolog.testimoni && psikolog.testimoni.length > 0 && (() => {
          const totalReviews = psikolog.testimoni.length;
          const avgRating =
            psikolog.testimoni.reduce((sum, t) => sum + (t.rating || 5), 0) / totalReviews;
          const avgFormatted = avgRating.toFixed(1);
          const recentRatings = psikolog.testimoni.slice(0, 4);

          const getInitials = (name?: string) => {
            const cleaned = (name || 'K').replace(/\*/g, '').trim();
            const parts = cleaned.split(/\s+/).filter(Boolean);
            if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
            return (cleaned[0] || 'K').toUpperCase();
          };

          const formatReviewDate = (dateStr?: string) => {
            if (!dateStr) return null;
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return null;
            return d.toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
          };

          const renderStarRow = (ratingValue: number) => (
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => {
                const filled = ratingValue >= s;
                const half = !filled && ratingValue >= s - 0.5;
                return (
                  <span key={s} className="relative inline-block text-xl sm:text-2xl leading-none">
                    <span className="text-gray-200">★</span>
                    {(filled || half) && (
                      <span
                        className="absolute inset-0 overflow-hidden text-amber-500"
                        style={{ width: filled ? '100%' : '50%' }}
                      >
                        ★
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          );

          return (
            <section className="space-y-4 pt-3 pb-6">
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-gray-900">
                Ulasan dan rating
              </h3>

              {/* Card Ringkasan Rating (Referensi Gambar 3) */}
              <div className="max-w-2xl space-y-3">
                <div className="rounded-2xl border border-gray-200 bg-white shadow-2xs overflow-hidden">
                  <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                          {avgFormatted}
                        </span>
                        <span
                          title="Rata-rata rating berdasarkan ulasan klien terverifikasi"
                          className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-600 text-white text-[10px] font-bold cursor-help"
                        >
                          i
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                        {totalReviews} rating
                      </p>
                    </div>

                    {renderStarRow(avgRating)}
                  </div>

                  {/* Rating Terbaru */}
                  <div className="border-t border-gray-100 bg-gray-50/50 px-5 py-3 flex items-center gap-3 overflow-x-auto">
                    <span className="text-xs text-gray-500 font-medium whitespace-nowrap shrink-0">
                      Rating Terbaru
                    </span>
                    <div className="flex items-center gap-2">
                      {recentRatings.map((item, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-800 shrink-0 shadow-2xs"
                        >
                          <span className="text-amber-500 text-xs leading-none">★</span>
                          {(item.rating || 5).toFixed(1)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Tombol Lihat Semua */}
                <button
                  type="button"
                  onClick={() => setShowAllReviewsModal(true)}
                  className="w-full py-2.5 px-6 rounded-full border border-[#561269] text-[#561269] font-bold text-sm hover:bg-purple-50 transition-colors cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>

              {/* Modal Semua Ulasan (Referensi Gambar 2) */}
              {showAllReviewsModal && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                  onClick={() => setShowAllReviewsModal(false)}
                >
                  <div
                    className="bg-white rounded-3xl w-full max-w-lg max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header Modal */}
                    <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowAllReviewsModal(false)}
                        aria-label="Tutup ulasan"
                        className="p-1.5 rounded-full hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <h4 className="text-base sm:text-lg font-bold text-gray-900">
                        Ulasan dan rating
                      </h4>
                    </div>

                    {/* Isi Scrollable */}
                    <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-gray-50/40">
                      {/* Ringkasan di atas */}
                      <div className="rounded-2xl border border-gray-200 bg-white shadow-2xs overflow-hidden">
                        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-2xl font-extrabold text-gray-900 tracking-tight">
                                {avgFormatted}
                              </span>
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-600 text-white text-[10px] font-bold">
                                i
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">{totalReviews} rating</p>
                          </div>
                          {renderStarRow(avgRating)}
                        </div>
                        <div className="border-t border-gray-100 bg-gray-50/50 px-4 py-2.5 flex items-center gap-2.5 overflow-x-auto">
                          <span className="text-xs text-gray-500 font-medium whitespace-nowrap shrink-0">
                            Rating Terbaru
                          </span>
                          <div className="flex items-center gap-1.5">
                            {recentRatings.map((item, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-800 shrink-0"
                              >
                                <span className="text-amber-500 text-xs leading-none">★</span>
                                {(item.rating || 5).toFixed(1)}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Daftar Semua Ulasan */}
                      <div className="space-y-4">
                        <h5 className="text-sm sm:text-base font-bold text-gray-900">
                          Semua ulasan
                        </h5>

                        <div className="space-y-5">
                          {psikolog.testimoni.map((testi, idx) => {
                            const formattedDate = formatReviewDate(testi.tanggal);
                            return (
                              <div key={idx} className="space-y-2.5">
                                {/* Baris Profil Klien + Pill Rating */}
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-full bg-[#561269] text-white font-bold text-sm flex items-center justify-center shrink-0">
                                      {getInitials(testi.pemberi)}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-gray-900 truncate">
                                        {testi.pemberi || 'Klien Empathika'}
                                      </p>
                                      <p className="text-xs text-gray-500 truncate">
                                        Klien terverifikasi Empathika
                                      </p>
                                    </div>
                                  </div>

                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 bg-white text-xs font-bold text-gray-800 shrink-0">
                                    <span className="text-amber-500 text-xs leading-none">★</span>
                                    {(testi.rating || 5).toFixed(1)}
                                  </span>
                                </div>

                                {/* Bubble Kotak Ulasan */}
                                <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-2 shadow-2xs">
                                  <p className="text-sm text-gray-800 leading-relaxed">
                                    {testi.kutipan}
                                  </p>
                                  {testi.layanan && (
                                    <div className="flex items-center gap-1.5 text-xs text-gray-500 pt-0.5">
                                      <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                      </svg>
                                      <span className="truncate">{testi.layanan}</span>
                                    </div>
                                  )}
                                </div>

                                {/* Tanggal */}
                                {formattedDate && (
                                  <p className="text-xs text-gray-400 pl-1">
                                    Diulas pada {formattedDate}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          );
        })()}

      </div>

      {/* 7. Section Bawah / CTA */}
      <section className="w-full bg-[#EAEAEA] py-16 sm:py-24 px-4 sm:px-6 mt-20 text-center">
        <div className="max-w-4xl mx-auto space-y-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#3B074B] leading-tight">
            Satu cerita bisa menjadi awal dari perubahan.
            <br />
            Mulai konsultasimu hari ini.
          </h2>

          <div>
            <Link
              href={withBiro(`/konseling/jadwal?psikologId=${psikolog.id}&psikologName=${encodeURIComponent(psikolog.nama_gelar || (psikolog as any).account?.nama || "")}&layanan=${encodeURIComponent(resolvedLayanan)}`) as any}
              className="inline-block bg-[#EAB308] hover:bg-[#CA9A06] text-black font-bold text-base sm:text-lg md:text-xl px-10 sm:px-14 py-3.5 sm:py-4 rounded-full shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Daftar Sesi
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
