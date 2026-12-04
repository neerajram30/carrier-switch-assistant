import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiSettingsController } from './ai-settings.controller.js';
import { AiSettingsService } from './ai-settings.service.js';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [AiSettingsController],
  providers: [AiSettingsService, AiQuotaService],
  exports: [AiSettingsService, AiQuotaService],
})
export class AiSettingsModule {}
