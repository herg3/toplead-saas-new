import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStoreDto } from './dto/store.dto';

@Injectable()
export class StoreService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: number) {
    return this.prisma.store.findMany({
      where: { tenantId },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(tenantId: number, id: number) {
    const store = await this.prisma.store.findFirst({
      where: { id, tenantId },
    });

    if (!store) {
      throw new NotFoundException('门店不存在');
    }

    return store;
  }

  async create(tenantId: number, dto: Omit<CreateStoreDto, 'tenantId'> & { code?: string }) {
    const code = dto.code?.trim() || (await this.nextStoreCode(tenantId));

    try {
      return await this.prisma.store.create({
        data: {
          tenantId,
          name: dto.name,
          code,
          address: dto.address,
          phone: dto.phone,
          businessHours: dto.businessHours,
          status: 1,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('该租户下门店编码已存在');
      }
      throw error;
    }
  }

  private async nextStoreCode(tenantId: number): Promise<string> {
    const count = await this.prisma.store.count({ where: { tenantId } });
    return `S${String(count + 1).padStart(3, '0')}`;
  }
}
