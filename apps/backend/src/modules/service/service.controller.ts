/**
 * 文件路径: src/modules/service/service.controller.ts
 * 功能: 主营业务板块控制器
 */

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ServiceService } from './service.service';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';

@ApiTags('业务板块')
@Controller('service')
export class ServiceController {
  constructor(private readonly serviceService: ServiceService) {}

  // ==================== 公开API ====================

  @Get('public/list')
  @ApiOperation({ summary: '获取业务板块列表(公开)' })
  async getPublicList(@Query('tenantId', ParseIntPipe) tenantId: number) {
    return this.serviceService.getPublicList(tenantId);
  }

  @Get('public/:id')
  @ApiOperation({ summary: '获取业务板块详情(公开)' })
  async getPublicDetail(
    @Query('tenantId', ParseIntPipe) tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.serviceService.getPublicDetail(tenantId, id);
  }

  // ==================== 需要认证的API ====================

  @Get()
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取业务板块列表' })
  async findAll(
    @TenantId() tenantId: number,
    @Query('includeDisabled') includeDisabled?: string,
  ) {
    return this.serviceService.findAll(
      tenantId,
      includeDisabled === 'true',
    );
  }

  @Get(':id')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取业务板块详情' })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.serviceService.getDetail(tenantId, id);
  }

  @Post()
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '创建业务板块' })
  async create(
    @TenantId() tenantId: number,
    @Body() data: {
      name: string;
      description?: string;
      coverImage?: string;
      detailContent?: string;
      relatedCourses?: number[];
      relatedCoaches?: number[];
      sortOrder?: number;
      status?: number;
    },
  ) {
    return this.serviceService.create(tenantId, data);
  }

  @Put(':id')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '更新业务板块' })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() data: {
      name?: string;
      description?: string;
      coverImage?: string;
      detailContent?: string;
      relatedCourses?: number[];
      relatedCoaches?: number[];
      sortOrder?: number;
      status?: number;
    },
  ) {
    return this.serviceService.update(tenantId, id, data);
  }

  @Delete(':id')
  @UseGuards(OwnerAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '删除业务板块' })
  async remove(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.serviceService.remove(tenantId, id);
  }
}
