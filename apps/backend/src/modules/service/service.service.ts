/**
 * 文件路径: src/modules/service/service.service.ts
 * 功能: 主营业务板块服务
 */

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ServiceService {
  constructor(private prisma: PrismaService) {}

  /**
   * 获取业务板块列表
   */
  async findAll(tenantId: number, includeDisabled = false) {
    const where: any = { tenantId };
    if (!includeDisabled) {
      where.status = 1;
    }

    return this.prisma.serviceSection.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
    });
  }

  /**
   * 获取单个业务板块
   */
  async findOne(tenantId: number, id: number) {
    const section = await this.prisma.serviceSection.findFirst({
      where: { id, tenantId },
    });

    if (!section) {
      throw new NotFoundException('业务板块不存在');
    }

    return section;
  }

  /**
   * 获取业务板块详情(带关联数据)
   */
  async getDetail(tenantId: number, id: number) {
    const section = await this.findOne(tenantId, id);

    // 解析关联课程和教练
    const relatedCourseIds = section.relatedCourses
      ? JSON.parse(section.relatedCourses)
      : [];
    const relatedCoachIds = section.relatedCoaches
      ? JSON.parse(section.relatedCoaches)
      : [];

    // 获取关联课程
    const courses =
      relatedCourseIds.length > 0
        ? await this.prisma.course.findMany({
            where: { id: { in: relatedCourseIds }, tenantId, status: 1 },
            select: {
              id: true,
              name: true,
              coverImage: true,
              duration: true,
              price: true,
            },
          })
        : [];

    // 获取关联教练
    const coaches =
      relatedCoachIds.length > 0
        ? await this.prisma.coach.findMany({
            where: { id: { in: relatedCoachIds }, tenantId, status: 1 },
            select: {
              id: true,
              name: true,
              avatar: true,
              specialty: true,
              introduction: true,
            },
          })
        : [];

    return {
      ...section,
      courses,
      coaches,
    };
  }

  /**
   * 创建业务板块
   */
  async create(
    tenantId: number,
    data: {
      name: string;
      description?: string;
      coverImage?: string;
      detailContent?: string;
      relatedCourses?: number[];
      relatedCoaches?: number[];
      sortOrder?: number;
      status?: number;
    }
  ) {
    return this.prisma.serviceSection.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        coverImage: data.coverImage,
        detailContent: data.detailContent,
        relatedCourses: data.relatedCourses
          ? JSON.stringify(data.relatedCourses)
          : null,
        relatedCoaches: data.relatedCoaches
          ? JSON.stringify(data.relatedCoaches)
          : null,
        sortOrder: data.sortOrder || 0,
        status: data.status ?? 1,
      },
    });
  }

  /**
   * 更新业务板块
   */
  async update(
    tenantId: number,
    id: number,
    data: {
      name?: string;
      description?: string;
      coverImage?: string;
      detailContent?: string;
      relatedCourses?: number[];
      relatedCoaches?: number[];
      sortOrder?: number;
      status?: number;
    }
  ) {
    await this.findOne(tenantId, id);

    const updateData: any = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.coverImage !== undefined) updateData.coverImage = data.coverImage;
    if (data.detailContent !== undefined) updateData.detailContent = data.detailContent;
    if (data.relatedCourses !== undefined)
      updateData.relatedCourses = JSON.stringify(data.relatedCourses);
    if (data.relatedCoaches !== undefined)
      updateData.relatedCoaches = JSON.stringify(data.relatedCoaches);
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.status !== undefined) updateData.status = data.status;

    return this.prisma.serviceSection.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * 删除业务板块
   */
  async remove(tenantId: number, id: number) {
    await this.findOne(tenantId, id);

    return this.prisma.serviceSection.delete({
      where: { id },
    });
  }

  /**
   * 公开获取业务板块列表(小程序用)
   */
  async getPublicList(tenantId: number) {
    return this.prisma.serviceSection.findMany({
      where: { tenantId, status: 1 },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        coverImage: true,
      },
    });
  }

  /**
   * 公开获取业务板块详情(小程序用)
   */
  async getPublicDetail(tenantId: number, id: number) {
    return this.getDetail(tenantId, id);
  }
}
