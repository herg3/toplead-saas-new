import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { UploadModule } from '../upload/upload.module';
import {
  CoachCustomerController,
  CoachSalesController,
  CustomerTagController,
  CustomerOwnerController,
} from './customer.controller';
import { CustomerService } from './customer.service';

@Module({
  imports: [PrismaModule, UploadModule],
  controllers: [
    CustomerOwnerController,
    CustomerTagController,
    CoachSalesController,
    CoachCustomerController,
  ],
  providers: [CustomerService],
  exports: [CustomerService],
})
export class CustomerModule {}
