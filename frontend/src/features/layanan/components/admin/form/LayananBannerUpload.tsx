"use client"

import React from "react"
import Image from "next/image"
import { CloudUpload, X } from "lucide-react"

interface LayananBannerUploadProps {
  imagePreview: string | null
  fileInputRef: React.RefObject<HTMLInputElement>
  onImageClick: () => void
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveImage: (e: React.MouseEvent) => void
}

export default function LayananBannerUpload({
  imagePreview,
  fileInputRef,
  onImageClick,
  onImageChange,
  onRemoveImage,
}: LayananBannerUploadProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Poster / Banner Layanan
      </label>
      <div
        className={`mt-1 flex justify-center border-2 ${
          imagePreview
            ? "border-solid border-gray-200 p-2"
            : "border-dashed border-gray-300 px-6 pt-10 pb-10 hover:bg-gray-100"
        } rounded-lg bg-gray-50 transition-colors cursor-pointer relative overflow-hidden`}
        onClick={onImageClick}
        style={{ minHeight: "160px" }}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={onImageChange}
          accept="image/jpeg, image/png, image/webp"
          className="hidden"
        />

        {imagePreview ? (
          <div className="relative w-full h-full min-h-[160px] flex items-center justify-center bg-gray-100 rounded-md">
            <Image
              src={imagePreview}
              alt="Preview"
              width={300}
              height={160}
              className="max-h-[160px] w-auto object-contain"
            />
            <div className="absolute top-2 left-2 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-xs text-white text-[11px] font-medium pointer-events-none">
              1200 × 675 px (16:9)
            </div>
            <button
              type="button"
              onClick={onRemoveImage}
              className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors shadow-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 text-center my-auto p-2">
            <CloudUpload className="mx-auto h-8 w-8 text-[#561269]" />
            <div className="text-sm font-semibold text-gray-700">
              Klik untuk upload gambar poster / banner layanan
            </div>
            <p className="text-xs font-medium text-gray-600">
              Rekomendasi ukuran:{" "}
              <span className="font-bold text-[#561269]">
                1200 × 675 piksel (Landscape / Memanjang, Rasio 16:9)
              </span>
            </p>
            <p className="text-[11px] text-gray-400">
              Format: JPG, PNG, WebP (Maks. 2MB) • Otomatis disesuaikan untuk kartu layanan klien
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
