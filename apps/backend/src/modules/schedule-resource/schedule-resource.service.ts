import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateScheduleResourceDto,
  QueryScheduleResourceDto,
  UpdateScheduleResourceDto,
} from './dto';

@Injectable()
export class ScheduleResourceService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: number, query: QueryScheduleResourceDto) {
    const { keyword, type, status, page = 1, pageSize = 50 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.ScheduleResourceWhereInput = { tenantId };

    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { code: { contains: keyword } },
      ];
    }

    if (type) {
      where.type = type;
    }

    if (status !== undefined) {
      where.status = status;
    }

    const [list, total] = await Promise.all([
      this.prisma.scheduleResource.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ status: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.scheduleResource.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async create(tenantId: number, dto: CreateScheduleResourceDto) {
    await this.assertUnique(tenantId, dto.name, dto.code);

    return this.prisma.scheduleResource.create({
      data: {
        tenantId,
        name: dto.name.trim(),
        code: dto.code?.trim() || null,
        type: (dto.type || 'ROOM').trim().toUpperCase(),
        capacity: dto.capacity ?? null,
        remark: dto.remark?.trim() || null,
        status: 1,
      },
    });
  }

  async update(tenantId: number, id: number, dto: UpdateScheduleResourceDto) {
    const resource = await this.prisma.scheduleResource.findFirst({
      where: { id, tenantId },
    });

    if (!resource) {
      throw new NotFoundException('排课资源不存在');
    }

    await this.assertUnique(
      tenantId,
      dto.name?.trim(),
      dto.code?.trim(),
      id,
    );

    return this.prisma.scheduleResource.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        code: dto.code !== undefined ? dto.code?.trim() || null : undefined,
        type: dto.type?.trim().toUpperCase(),
        capacity: dto.capacity,
        status: dto.status,
        remark: dto.remark !== undefined ? dto.remark?.trim() || null : undefined,
      },
    });
  }

  async remove(tenantId: number, id: number) {
    const resource = await this.prisma.scheduleResource.findFirst({
      where: { id, tenantId },
    });

    if (!resource) {
      throw new NotFoundException('排课资源不存在');
    }

    const usedCount = await this.prisma.courseSchedule.count({
      where: {
        tenantId,
        resourceId: id,
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      },
    });

    if (usedCount > 0) {
      throw new BadRequestException('该资源仍有关联排课，无法删除');
    }

    await this.prisma.scheduleSeries.updateMany({
      where: {
        tenantId,
        resourceId: id,
      },
      data: {
        resourceId: null,
      },
    });

    return this.prisma.scheduleResource.delete({
      where: { id },
    });
  }

  private async assertUnique(
    tenantId: number,
    name?: string,
    code?: string,
    excludeId?: number,
  ) {
    if (!name && !code) {
      return;
    }

    const where: Prisma.ScheduleResourceWhereInput = {
      tenantId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: [
        ...(name ? [{ name }] : []),
        ...(code ? [{ code }] : []),
      ],
    };

    const existing = await this.prisma.scheduleResource.findFirst({ where });

    if (existing) {
      if (code && existing.code === code) {
        throw new BadRequestException('资源编码已存在');
      }

      throw new BadRequestException('资源名称已存在');
    }
  }
}
