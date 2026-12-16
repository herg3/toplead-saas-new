import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlatformAuthGuard } from '../../common/guards/platform-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UpdatePlatformAgreementDto } from './dto';
import { PlatformAgreementService } from './agreement.service';

@ApiTags('公开-协议')
@Controller('agreements/public')
export class AgreementPublicController {
  constructor(private readonly agreementService: PlatformAgreementService) {}

  @Get(':type')
  @ApiOperation({ summary: '获取公开协议内容' })
  findPublic(@Param('type') type: string) {
    return this.agreementService.findPublic(type);
  }
}

@ApiTags('P端-协议管理')
@ApiBearerAuth()
@UseGuards(PlatformAuthGuard)
@Controller('platform/agreements')
export class PlatformAgreementController {
  constructor(private readonly agreementService: PlatformAgreementService) {}

  @Get()
  @ApiOperation({ summary: '获取全部平台协议' })
  findAll() {
    return this.agreementService.findAll();
  }

  @Get(':type')
  @ApiOperation({ summary: '获取单个平台协议' })
  findOne(@Param('type') type: string) {
    return this.agreementService.findOne(type);
  }

  @Put(':type')
  @ApiOperation({ summary: '更新平台协议' })
  update(
    @Param('type') type: string,
    @Body() dto: UpdatePlatformAgreementDto,
    @CurrentUser('id') operatorId: number,
  ) {
    return this.agreementService.update(type, dto, operatorId);
  }
}
