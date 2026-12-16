import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StoreService } from './store.service';
import { CreateStoreDto } from './dto/store.dto';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';

@ApiTags('门店')
@ApiBearerAuth()
@Controller('stores')
@UseGuards(OwnerAuthGuard)
export class StoreController {
  constructor(private readonly storeService: StoreService) {}

  @Get()
  @ApiOperation({ summary: '门店列表（当前租户）' })
  list(@TenantId() tenantId: number) {
    return this.storeService.list(tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: '门店详情' })
  detail(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.storeService.findOne(tenantId, id);
  }
}

@ApiTags('平台-门店')
@ApiBearerAuth()
@Controller('platform/stores')
@UseGuards(PlatformAuthGuard)
export class PlatformStoreController {
  constructor(private readonly storeService: StoreService) {}

  @Post()
  @ApiOperation({ summary: '平台为租户创建门店（F-ORG-02：门店增删由平台确认）' })
  create(@Body() dto: CreateStoreDto) {
    const { tenantId, ...rest } = dto;
    return this.storeService.create(tenantId, rest);
  }
}
