import type { PrismaClient } from '@prisma/client'
import type { CreateBlogInput, UpdateBlogInput, BlogQueryInput } from './blog.schema'

export class BlogRepository {
  constructor(private prisma: PrismaClient) {}

  private toSlugBase(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'artikel'
  }

  private async generateUniqueSlug(judul: string, excludeId?: string): Promise<string> {
    const base = this.toSlugBase(judul)
    let candidate = base
    for (let counter = 2; counter <= 1000; counter += 1) {
      const existing = await this.prisma.artikelBlog.findFirst({
        where: {
          slug: candidate,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
      })
      if (!existing) return candidate
      candidate = `${base}-${counter}`
    }
    return `${base}-${Date.now()}`
  }

  async findAll(query?: BlogQueryInput) {
    const page = query?.page ?? 1
    const limit = query?.limit ?? 10
    const skip = (page - 1) * limit

    const where: any = {}
    if (query?.search) {
      where.OR = [
        { judul: { contains: query.search, mode: 'insensitive' as const } },
        { isi: { contains: query.search, mode: 'insensitive' as const } },
      ]
    }
    if (query?.kategori) {
      where.kategori = query.kategori
    }
    if (query?.status && query.status !== 'ALL') {
      where.status = query.status
    } else if (!query?.status) {
      where.status = 'PUBLISHED'
    }

    const [items, total] = await Promise.all([
      this.prisma.artikelBlog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tanggal_terbit: 'desc' },
      }),
      this.prisma.artikelBlog.count({ where }),
    ])

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async findById(idOrSlug: string) {
    return this.prisma.artikelBlog.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
    })
  }

  async create(data: CreateBlogInput) {
    const slug = data.slug?.trim()
      ? await this.generateUniqueSlug(data.slug)
      : await this.generateUniqueSlug(data.judul)

    return this.prisma.artikelBlog.create({
      data: {
        judul: data.judul,
        slug,
        isi: data.isi,
        banner_url: data.banner_url ?? null,
        kategori: data.kategori ?? null,
        status: data.status ?? 'PUBLISHED',
        ...(data.tanggal_terbit ? { tanggal_terbit: new Date(data.tanggal_terbit) } : {}),
      },
    })
  }

  async update(id: string, data: UpdateBlogInput) {
    let nextSlug: string | undefined
    if (data.slug !== undefined && data.slug?.trim()) {
      nextSlug = await this.generateUniqueSlug(data.slug, id)
    } else if (data.judul !== undefined) {
      nextSlug = await this.generateUniqueSlug(data.judul, id)
    }

    return this.prisma.artikelBlog.update({
      where: { id },
      data: {
        ...(data.judul !== undefined && { judul: data.judul }),
        ...(nextSlug !== undefined && { slug: nextSlug }),
        ...(data.isi !== undefined && { isi: data.isi }),
        ...(data.banner_url !== undefined && { banner_url: data.banner_url }),
        ...(data.kategori !== undefined && { kategori: data.kategori }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.tanggal_terbit !== undefined && {
          tanggal_terbit: new Date(data.tanggal_terbit),
        }),
      },
    })
  }

  async delete(id: string) {
    return this.prisma.artikelBlog.delete({
      where: { id },
    })
  }
}
