import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { QueryDigitalTrainingPlanDto } from './dto';
import { PlatformDigitalAssetsService } from './digital-assets.service';

@ApiTags('P端-数字资产')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/digital-assets')
export class PlatformDigitalAssetsController {
  constructor(private readonly digitalAssetsService: PlatformDigitalAssetsService) {}

  @Get('training-plans')
  @ApiOperation({ summary: '获取训练计划资产列表' })
  findTrainingPlans(@Query() query: QueryDigitalTrainingPlanDto) {
    return this.digitalAssetsService.findTrainingPlans(query);
  }
}

