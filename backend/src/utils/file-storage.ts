import { existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { env } from '../config/env'
import { deleteFromR2, isR2Configured } from '../lib/r2-storage'

/**
 * Menghapus file fisik dari storage lokal (`/uploads/...`) atau dari Cloudflare R2.
 * @param fileUrl URL lengkap atau path relatif file
 */
export function deleteUploadedFile(fileUrl?: string | null): void {
  if (!fileUrl) return

  try {
    const cleanedPath = fileUrl.split('?')[0]

    // 1. Cek jika URL berasal dari Cloudflare R2 (Public atau Private endpoint)
    if (isR2Configured()) {
      const publicUrlBase = env.R2_PUBLIC_URL?.trim().replace(/\/$/, '')
      if (publicUrlBase && cleanedPath.startsWith(`${publicUrlBase}/`)) {
        const key = cleanedPath.slice(publicUrlBase.length + 1)
        if (key && !key.includes('..')) {
          void deleteFromR2(key, 'public').catch((err) =>
            console.warn(`[deleteUploadedFile] Gagal menghapus file R2 public "${key}":`, err)
          )
        }
        return
      }

      const mediaParts = cleanedPath.split('/upload/media/')
      if (mediaParts.length >= 2 && mediaParts[1] && !mediaParts[1].includes('..')) {
        void deleteFromR2(mediaParts[1], 'public').catch((err) =>
          console.warn(`[deleteUploadedFile] Gagal menghapus file R2 public "${mediaParts[1]}":`, err)
        )
        return
      }

      const docParts = cleanedPath.split('/upload/dokumen/')
      if (docParts.length >= 2 && docParts[1] && !docParts[1].includes('..')) {
        void deleteFromR2(docParts[1], 'private').catch((err) =>
          console.warn(`[deleteUploadedFile] Gagal menghapus file R2 private "${docParts[1]}":`, err)
        )
        return
      }
    }

    // 2. Fallback: Hapus dari direktori storage lokal `public/uploads`
    const parts = cleanedPath.split('/uploads/')
    if (parts.length < 2) return

    const relativeSubpath = parts[1]
    if (!relativeSubpath || relativeSubpath.includes('..')) {
      return
    }

    const fullPath = join(process.cwd(), 'public', 'uploads', relativeSubpath)
    if (existsSync(fullPath)) {
      unlinkSync(fullPath)
    }
  } catch (err) {
    console.warn(`[deleteUploadedFile] Gagal menghapus file "${fileUrl}":`, err)
  }
}

