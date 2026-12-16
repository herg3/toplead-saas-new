import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PublicCacheService } from './public-cache.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisService, PublicCacheService],
  exports: [RedisService, PublicCacheService],
})
export class RedisModule {}
