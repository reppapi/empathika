import type { FastifyInstance } from 'fastify'
import { BlogRepository } from './blog.repository'
import type { CreateBlogInput, UpdateBlogInput, BlogQueryInput } from './blog.schema'
import { deleteUploadedFile } from '../../utils/file-storage'

export class BlogService {
  private repo: BlogRepository

  constructor(fastify: FastifyInstance) {
    this.repo = new BlogRepository(fastify.prisma)
  }

  async getAll(query?: BlogQueryInput) {
    return this.repo.findAll(query)
  }

  async getById(id: string) {
    const item = await this.repo.findById(id)
    if (!item) {
      throw Object.assign(new Error('Artikel blog tidak ditemukan'), { statusCode: 404 })
    }
    return item
  }

  async create(data: CreateBlogInput) {
    return this.repo.create(data)
  }

  async update(id: string, data: UpdateBlogInput) {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Artikel blog tidak ditemukan'), { statusCode: 404 })
    }

    const updated = await this.repo.update(existing.id, data)
    if (data.banner_url !== undefined && existing.banner_url && existing.banner_url !== data.banner_url) {
      deleteUploadedFile(existing.banner_url)
    }
    return updated
  }

  async delete(id: string) {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Artikel blog tidak ditemukan'), { statusCode: 404 })
    }
    const deleted = await this.repo.delete(existing.id)
    if (existing.banner_url) {
      deleteUploadedFile(existing.banner_url)
    }
    return deleted
  }
}
