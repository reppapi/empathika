import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createWriteStream, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { env } from '../config/env'

export type StorageVisibility = 'public' | 'private'

export interface UploadStorageParams {
  buffer: Buffer
  /** Key object di R2, contoh: "images/abc.webp", "videos/xyz.mp4", "laporan-psikotes/doc.pdf" */
  key: string
  contentType: string
  visibility: StorageVisibility
  /** Subfolder lokal di bawah public/uploads jika fallback lokal dipakai (kosongkan jika langsung di public/uploads) */
  localSubdir?: string
  filename: string
}

export interface UploadStorageResult {
  url: string
  key: string
  provider: 'r2' | 'local'
}

let cachedR2Client: S3Client | null = null

export function isR2Configured(): boolean {
  return Boolean(
    env.R2_ACCOUNT_ID?.trim() &&
      env.R2_ACCESS_KEY_ID?.trim() &&
      env.R2_SECRET_ACCESS_KEY?.trim()
  )
}

export function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new Error('Konfigurasi Cloudflare R2 belum lengkap di environment variables.')
  }

  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${env.R2_ACCOUNT_ID!.trim()}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!.trim(),
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!.trim(),
      },
    })
  }

  return cachedR2Client
}

function getBucketName(visibility: StorageVisibility): string {
  return visibility === 'public' ? env.R2_PUBLIC_BUCKET : env.R2_PRIVATE_BUCKET
}

function getApiBaseUrl(): string {
  return (env.BASE_URL ?? `http://localhost:${env.PORT}`).replace(/\/$/, '')
}

/**
 * Mengunggah buffer file ke Cloudflare R2 jika dikonfigurasi,
 * atau fallback otomatis ke folder lokal `public/uploads` saat development.
 */
export async function uploadToStorage(params: UploadStorageParams): Promise<UploadStorageResult> {
  const { buffer, key, contentType, visibility, localSubdir, filename } = params
  const baseUrl = getApiBaseUrl()

  if (isR2Configured()) {
    const client = getR2Client()
    const bucket = getBucketName(visibility)

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    )

    if (visibility === 'public') {
      const publicUrlBase = env.R2_PUBLIC_URL?.trim().replace(/\/$/, '')
      const url = publicUrlBase ? `${publicUrlBase}/${key}` : `${baseUrl}/upload/media/${key}`
      return { url, key, provider: 'r2' }
    }

    // Bucket private selalu diakses melalui endpoint proxy/signed-redirect backend
    return {
      url: `${baseUrl}/upload/dokumen/${key}`,
      key,
      provider: 'r2',
    }
  }

  // Fallback lokal (development tanpa kredensial R2)
  const targetDir = localSubdir
    ? join(process.cwd(), 'public', 'uploads', localSubdir)
    : join(process.cwd(), 'public', 'uploads')

  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true })
  }

  const filepath = join(targetDir, filename)
  const writeStream = createWriteStream(filepath)
  writeStream.write(buffer)
  writeStream.end()

  await new Promise<void>((resolve, reject) => {
    writeStream.on('finish', resolve)
    writeStream.on('error', reject)
  })

  const urlPath = localSubdir ? `/uploads/${localSubdir}/${filename}` : `/uploads/${filename}`
  return {
    url: `${baseUrl}${urlPath}`,
    key,
    provider: 'local',
  }
}

/**
 * Membuat signed URL sementara (default 5 menit) untuk membaca object di R2.
 */
export async function getSignedR2Url(
  key: string,
  visibility: StorageVisibility = 'private',
  expiresInSeconds = 300
): Promise<string> {
  const client = getR2Client()
  const bucket = getBucketName(visibility)

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
    { expiresIn: expiresInSeconds }
  )
}

/**
 * Menghapus object dari Cloudflare R2 berdasarkan key dan visibilitas bucket.
 */
export async function deleteFromR2(key: string, visibility: StorageVisibility): Promise<void> {
  if (!isR2Configured()) return
  const client = getR2Client()
  const bucket = getBucketName(visibility)

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  )
}
