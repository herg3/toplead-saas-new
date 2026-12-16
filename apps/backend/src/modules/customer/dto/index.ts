import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QueryCustomerDto {
  @ApiPropertyOptional({ description: '搜索关键词，匹配昵称或手机号' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '当前负责教练 ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  responsibleCoachId?: number;

  @ApiPropertyOptional({ description: '风险状态' })
  @IsOptional()
  @IsString()
  riskStatus?: string;

  @ApiPropertyOptional({ description: '教练端标签筛选: new/expiring/inactive' })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({ description: '未来多少天内生日' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  birthdayDays?: number;

  @ApiPropertyOptional({ description: '规范化顾客标签 ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  tagId?: number;

  @ApiPropertyOptional({ description: '顾客分层: NEW/ACTIVE/INACTIVE/CHURN_RISK/HIGH_VALUE/BIRTHDAY' })
  @IsOptional()
  @IsString()
  segment?: string;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

export class UpdateCustomerProfileDto {
  @ApiPropertyOptional({ description: '性格' })
  @IsOptional()
  @IsString()
  personality?: string;

  @ApiPropertyOptional({ description: '上课需求' })
  @IsOptional()
  @IsString()
  trainingNeeds?: string;

  @ApiPropertyOptional({ description: '健身目标' })
  @IsOptional()
  @IsString()
  fitnessGoal?: string;

  @ApiPropertyOptional({ description: '运动基础' })
  @IsOptional()
  @IsString()
  sportBase?: string;

  @ApiPropertyOptional({ description: '伤病或禁忌说明' })
  @IsOptional()
  @IsString()
  injuryNote?: string;

  @ApiPropertyOptional({ description: '偏好上课时间' })
  @IsOptional()
  @IsString()
  preferredClassTime?: string;

  @ApiPropertyOptional({ description: '会员标签' })
  @IsOptional()
  @IsString()
  memberTags?: string;

  @ApiPropertyOptional({ description: '服务备注' })
  @IsOptional()
  @IsString()
  serviceNote?: string;

  @ApiPropertyOptional({ description: '风险状态' })
  @IsOptional()
  @IsString()
  riskStatus?: string;

  @ApiPropertyOptional({ description: '下次跟进日期' })
  @IsOptional()
  @IsDateString()
  nextFollowDate?: string;
}

export class TransferCustomerCoachDto {
  @ApiProperty({ description: '新负责教练 ID' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiProperty({ description: '转交原因' })
  @IsString()
  reason: string;
}

export class AdjustSalesCoachDto {
  @ApiProperty({ description: '会员卡 ID' })
  @IsInt()
  @Type(() => Number)
  memberCardId: number;

  @ApiPropertyOptional({ description: '销售教练 ID；为空表示无归属' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  salesCoachId?: number;

  @ApiPropertyOptional({ description: '调整原因' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class QueryCoachSalesDto {
  @ApiPropertyOptional({ description: '开始日期' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '结束日期' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: '教练 ID' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  coachId?: number;

  @ApiPropertyOptional({ description: '页码', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: '每页数量', default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number = 20;
}

export class UpsertCoachSalesTargetDto {
  @ApiProperty({ description: '教练 ID' })
  @IsInt()
  @Type(() => Number)
  coachId: number;

  @ApiProperty({ description: '目标月份 YYYY-MM' })
  @IsString()
  month: string;

  @ApiPropertyOptional({ description: '目标销售额' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  targetAmount?: number;

  @ApiPropertyOptional({ description: '目标开卡单数' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  targetCardCount?: number;

  @ApiPropertyOptional({ description: '目标新客数' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  targetNewCustomerCount?: number;
}

export class QuerySalesGrowthDto extends QueryCoachSalesDto {
  @ApiPropertyOptional({ description: '目标月份 YYYY-MM，不传默认当前月' })
  @IsOptional()
  @IsString()
  month?: string;
}

export class CreateCustomerTagDto {
  @ApiProperty({ description: '标签名' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: '标签分组' })
  @IsOptional()
  @IsString()
  groupName?: string;

  @ApiPropertyOptional({ description: '标签颜色' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '排序' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;
}

export class UpdateCustomerTagDto extends CreateCustomerTagDto {
  @ApiPropertyOptional({ description: '状态 0停用 1启用' })
  @IsOptional()
  @IsInt()
  @IsIn([0, 1])
  @Type(() => Number)
  status?: number;
}

export class AssignCustomerTagsDto {
  @ApiProperty({ description: '标签 ID 列表', type: [Number] })
  @IsArray()
  @Type(() => Number)
  tagIds: number[];
}

export class AuditReferralRewardDto {
  @ApiProperty({ description: '操作 APPROVE/REJECT/SETTLE' })
  @IsString()
  @IsIn(['APPROVE', 'REJECT', 'SETTLE'])
  action: string;

  @ApiPropertyOptional({ description: '奖励金额' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  rewardAmount?: number;

  @ApiPropertyOptional({ description: '原因' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SendBirthdayReminderDto {
  @ApiPropertyOptional({ description: '发送日期 YYYY-MM-DD，不传为今天' })
  @IsOptional()
  @IsDateString()
  bizDate?: string;
}

export class CreateCustomerFollowUpDto {
  @ApiProperty({ description: '顾客用户 ID' })
  @IsInt()
  @Type(() => Number)
  studentUserId: number;

  @ApiProperty({ description: '跟进内容' })
  @IsString()
  content: string;

  @ApiPropertyOptional({ description: '下次跟进日期' })
  @IsOptional()
  @IsDateString()
  nextFollowDate?: string;
}
