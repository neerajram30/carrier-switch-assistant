import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  OBJECT_STORAGE_PORT,
  type StorageProvider,
} from './object-storage.port.js';
import { S3StorageAdapter } from './s3-storage.adapter.js';
import { VercelBlobStorageAdapter } from './vercel-blob-storage.adapter.js';

export function resolveStorageProvider(
  configService: ConfigService,
): StorageProvider {
  const configured = configService
    .get<string>('STORAGE_PROVIDER')
    ?.trim()
    .toLowerCase();

  if (configured) {
    if (configured === 's3' || configured === 'vercel-blob') {
      return configured;
    }
    throw new Error(
      `Unsupported STORAGE_PROVIDER "${configured}". Expected "s3" or "vercel-blob".`,
    );
  }

  const nodeEnv =
    configService.get<string>('NODE_ENV')?.trim().toLowerCase() ??
    process.env.NODE_ENV?.trim().toLowerCase();

  return nodeEnv === 'production' ? 's3' : 'vercel-blob';
}

const logger = new Logger('StorageModule');

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: OBJECT_STORAGE_PORT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const provider = resolveStorageProvider(configService);
        logger.log(`Using object storage provider: ${provider}`);
        return provider === 's3'
          ? new S3StorageAdapter(configService)
          : new VercelBlobStorageAdapter(configService);
      },
    },
  ],
  exports: [OBJECT_STORAGE_PORT],
})
export class StorageModule {}
