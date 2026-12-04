import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../common/auth/admin.guard.js';
import { AuthGuard } from '../common/auth/auth.guard.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import type { CurrentUser as ICurrentUser } from '../common/auth/current-user.interface.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiSettingsService } from './ai-settings.service.js';
import { UpsertAiTierConfigDto } from './dto/upsert-ai-tier-config.dto.js';

@Controller()
@UseGuards(AuthGuard)
export class AiSettingsController {
  constructor(
    private readonly aiSettingsService: AiSettingsService,
    private readonly aiQuotaService: AiQuotaService,
  ) {}

  @Get('ai-settings/quota')
  getQuotaStatus(@CurrentUser('id') userId: string) {
    return this.aiQuotaService.getQuotaStatus(userId);
  }

  @Get('admin/ai-settings')
  @UseGuards(AdminGuard)
  getAdminConfigs() {
    return this.aiSettingsService.getAdminConfigs();
  }

  @Put('admin/ai-settings/:tier')
  @UseGuards(AdminGuard)
  upsertTierConfig(
    @CurrentUser() user: ICurrentUser,
    @Param('tier') tier: string,
    @Body() dto: UpsertAiTierConfigDto,
  ) {
    return this.aiSettingsService.upsertTierConfig(user.email, tier, dto);
  }
}
