import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CurrentUser } from './current-user.interface.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const ADMIN_EMAIL = 'neerajramachandran30@gmail.com';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: CurrentUser }>();
    const user = request.user;

    if (!user?.id) {
      throw new ForbiddenException(
        `Administrator access required (${ADMIN_EMAIL}).`,
      );
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true, role: true },
    });

    const email = (dbUser?.email || '').trim().toLowerCase();
    const isAdmin = dbUser?.role === 'ADMIN' || email === ADMIN_EMAIL;

    if (!isAdmin) {
      throw new ForbiddenException(
        `Administrator access required (${ADMIN_EMAIL}).`,
      );
    }

    request.user = {
      ...user,
      email: dbUser?.email,
      role: dbUser?.role,
    };

    return true;
  }
}
