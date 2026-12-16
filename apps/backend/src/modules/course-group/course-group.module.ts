import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';
import {
  CourseGroupOwnerRuleController,
  CourseGroupOwnerSessionController,
  CourseGroupPlatformController,
  CourseGroupPublicController,
  CourseGroupEntitlementController,
  CourseGroupUserController,
} from './course-group.controller';
import { CourseGroupService } from './course-group.service';

@Module({
  imports: [PrismaModule, UploadModule],
  controllers: [
    CourseGroupPublicController,
    CourseGroupOwnerRuleController,
    CourseGroupOwnerSessionController,
    CourseGroupUserController,
    CourseGroupEntitlementController,
    CourseGroupPlatformController,
  ],
  providers: [CourseGroupService],
  exports: [CourseGroupService],
})
export class CourseGroupModule {}
