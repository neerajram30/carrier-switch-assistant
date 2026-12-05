import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { CurrentUser } from './current-user.interface.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  getPrimaryAdminEmail,
  isConfiguredAdminEmail,
  normalizeEmail,
} from './admin-config.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private buildForbiddenMessage(): string {
    const primaryAdmin = getPrimaryAdminEmail(this.configService);
    return primaryAdmin
      ? `Administrator access required (${primaryAdmin}).`
      : 'Administrator access required.';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: CurrentUser }>();
    const user = request.user;

    if (!user?.id) {
      throw new ForbiddenException(this.buildForbiddenMessage());
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true, role: true },
    });

    const email = normalizeEmail(dbUser?.email);
    const isAdmin =
      dbUser?.role === 'ADMIN' ||
      isConfiguredAdminEmail(email, this.configService);

    if (!isAdmin) {
      throw new ForbiddenException(this.buildForbiddenMessage());
    }

    request.user = {
      ...user,
      email: dbUser?.email,
      role: dbUser?.role,
    };

    return true;
  }
}
