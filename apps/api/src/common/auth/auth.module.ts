import { Global, Module, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { CURRENT_USER_PROVIDER } from './current-user.provider.js';
import { HybridAuthUserProvider } from './hybrid-auth-user.provider.js';
import { AuthGuard } from './auth.guard.js';

const INSECURE_DEV_SECRETS = new Set([
  'csa-default-dev-jwt-secret-do-not-use-in-production',
  'career-switch-assistant-dev-secret-key-32-chars-long!',
]);

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    {
      provide: CURRENT_USER_PROVIDER,
      useClass: HybridAuthUserProvider,
    },
    HybridAuthUserProvider,
    AuthGuard,
  ],
  exports: [CURRENT_USER_PROVIDER, HybridAuthUserProvider, AuthGuard],
})
export class AuthModule implements OnModuleInit {
  constructor(
    @Optional()
    private readonly configService?: ConfigService,
  ) {}

  onModuleInit(): void {
    const env =
      this.configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
    if (env === 'development' || env === 'test') {
      return;
    }

    const authSecret =
      this.configService?.get<string>('AUTH_SECRET')?.trim() ??
      process.env.AUTH_SECRET?.trim();

    if (
      !authSecret ||
      authSecret.length < 32 ||
      INSECURE_DEV_SECRETS.has(authSecret)
    ) {
      throw new Error(
        `A strong AUTH_SECRET (>= 32 characters, not a dev placeholder) is required in "${env ?? 'undefined'}" environment.`,
      );
    }
  }
}
