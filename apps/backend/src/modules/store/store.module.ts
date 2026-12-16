import { Module } from '@nestjs/common';
import { StoreController, PlatformStoreController } from './store.controller';
import { StoreService } from './store.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [StoreController, PlatformStoreController],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
