import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthController } from './health/health.controller.js';
import { CareerProfileModule } from './career-profile/career-profile.module.js';
import { ResumeModule } from './resume/resume.module.js';
import { AuthModule } from './common/auth/auth.module.js';
import { AuthApiModule } from './auth/auth.module.js';
import { RoadmapModule } from './roadmap/roadmap.module.js';
import { AiSettingsModule } from './ai-settings/ai-settings.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '../../.env.local', '.env', '../../.env', 'apps/api/.env'],
    }),
    PrismaModule,
    AuthModule,
    AuthApiModule,
    AiSettingsModule,
    CareerProfileModule,
    ResumeModule,
    RoadmapModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
