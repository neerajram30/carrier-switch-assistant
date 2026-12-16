import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { CurrentUser } from './current-user.interface.js';
import { PrismaService } from '../../prisma/prisma.service.js';
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: CurrentUser }>();
    const user = request.user;

    if (!user?.id) {
      throw new ForbiddenException('Administrator access required.');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true, role: true },
    });

    if (dbUser?.role !== 'ADMIN') {
      throw new ForbiddenException('Administrator access required.');
    }

    request.user = {
      ...user,
      email: dbUser?.email,
      role: dbUser?.role,
    };

    return true;
  }
}
