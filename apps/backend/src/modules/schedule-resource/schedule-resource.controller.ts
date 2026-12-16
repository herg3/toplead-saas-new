import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { TenantId } from '../../common/decorators/tenant.decorator';
import {
  CreateScheduleResourceDto,
  QueryScheduleResourceDto,
  UpdateScheduleResourceDto,
} from './dto';
import { ScheduleResourceService } from './schedule-resource.service';

@ApiTags('排课资源')
@Controller('schedule-resource')
@UseGuards(OwnerAuthGuard)
@ApiBearerAuth()
export class ScheduleResourceController {
  constructor(private readonly scheduleResourceService: ScheduleResourceService) {}

  @Get()
  @ApiOperation({ summary: '获取排课资源列表' })
  async findAll(
    @TenantId() tenantId: number,
    @Query() query: QueryScheduleResourceDto,
  ) {
    return this.scheduleResourceService.findAll(tenantId, query);
  }

  @Post()
  @ApiOperation({ summary: '创建排课资源' })
  async create(
    @TenantId() tenantId: number,
    @Body() dto: CreateScheduleResourceDto,
  ) {
    return this.scheduleResourceService.create(tenantId, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新排课资源' })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScheduleResourceDto,
  ) {
    return this.scheduleResourceService.update(tenantId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除排课资源' })
  async remove(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.scheduleResourceService.remove(tenantId, id);
  }
}
