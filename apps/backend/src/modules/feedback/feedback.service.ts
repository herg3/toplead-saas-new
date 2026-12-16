/**
 * 意见反馈服务
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FeedbackService {
  constructor(private prisma: PrismaService) {}

  // ==================== C端 - 提交反馈 ====================

  async create(data: {
    tenantId?: number;
    userId: number;
    type: string;
    content: string;
    images?: string;
    contact?: string;
  }) {
    return this.prisma.feedback.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        type: data.type,
        content: data.content,
        images: data.images,
        contact: data.contact,
        status: 0,
      },
    });
  }

  // C端查询自己的反馈
  async getMyFeedbacks(userId: number, tenantId?: number) {
    const where: Prisma.FeedbackWhereInput = { userId };
    if (tenantId) where.tenantId = tenantId;
    return this.prisma.feedback.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, type: true, content: true, status: true,
        reply: true, repliedAt: true, createdAt: true,
      },
    });
  }

  // ==================== B端 - 反馈管理 ====================

  async getFeedbacks(tenantId: number, params: {
    page?: number;
    pageSize?: number;
    status?: number;
    type?: string;
    keyword?: string;
  }) {
    const { page = 1, pageSize = 20, status, type, keyword } = params;
    const skip = (page - 1) * pageSize;

    const where: Prisma.FeedbackWhereInput = { tenantId };
    if (status !== undefined) where.status = status;
    if (type) where.type = type;
    if (keyword) {
      where.OR = [
        { content: { contains: keyword } },
        { contact: { contains: keyword } },
      ];
    }

    const [total, list] = await Promise.all([
      this.prisma.feedback.count({ where }),
      this.prisma.feedback.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, nickname: true, phone: true } },
        },
      }),
    ]);

    return { total, page, pageSize, list };
  }

  async getDetail(tenantId: number, id: number) {
    const item = await this.prisma.feedback.findFirst({
      where: { id, tenantId },
      include: { user: { select: { id: true, nickname: true, phone: true } } },
    });
    if (!item) throw new NotFoundException('反馈不存在');
    return item;
  }

  async reply(tenantId: number, id: number, repliedBy: number, reply: string) {
    const item = await this.prisma.feedback.findFirst({ where: { id, tenantId } });
    if (!item) throw new NotFoundException('反馈不存在');
    return this.prisma.feedback.update({
      where: { id },
      data: {
        reply,
        repliedAt: new Date(),
        repliedBy,
        status: 2,
      },
    });
  }

  async updateStatus(tenantId: number, id: number, status: number) {
    const item = await this.prisma.feedback.findFirst({ where: { id, tenantId } });
    if (!item) throw new NotFoundException('反馈不存在');
    return this.prisma.feedback.update({ where: { id }, data: { status } });
  }

  async getStats(tenantId: number) {
    const [total, pending, processing, done] = await Promise.all([
      this.prisma.feedback.count({ where: { tenantId } }),
      this.prisma.feedback.count({ where: { tenantId, status: 0 } }),
      this.prisma.feedback.count({ where: { tenantId, status: 1 } }),
      this.prisma.feedback.count({ where: { tenantId, status: 2 } }),
    ]);
    return { total, pending, processing, done };
  }
}
