import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service.js';
import { isConfiguredAdminEmail } from '../common/auth/admin-config.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { OAuthSyncDto } from './dto/oauth-sync.dto.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name?: string | null;
  role?: 'admin' | 'user';
  tier?: 'free' | 'premium';
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    name?: string | null;
    image?: string | null;
    role: 'admin' | 'user';
    tier: 'free' | 'premium';
    hasProfile?: boolean;
  };
  accessToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getJwtSecret(): string {
    return (
      this.configService.get<string>('AUTH_SECRET') ||
      process.env.AUTH_SECRET ||
      'csa-default-dev-jwt-secret-do-not-use-in-production'
    );
  }

  private resolveRole(email: string, dbRole?: string | null): 'admin' | 'user' {
    if (
      dbRole === 'ADMIN' ||
      isConfiguredAdminEmail(email, this.configService)
    ) {
      return 'admin';
    }
    return 'user';
  }

  private resolveTier(dbTier?: string | null): 'free' | 'premium' {
    return dbTier === 'PREMIUM' ? 'premium' : 'free';
  }

  generateToken(user: {
    id: string;
    email: string;
    name?: string | null;
    role?: string | null;
    tier?: string | null;
  }): string {
    const role = this.resolveRole(user.email, user.role);
    const tier = this.resolveTier(user.tier);
    const payload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role,
      tier,
    };
    return jwt.sign(payload, this.getJwtSecret(), { expiresIn: '7d' });
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      return jwt.verify(token, this.getJwtSecret()) as AuthTokenPayload;
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired authentication token',
      );
    }
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictException(
        'An account with this email address already exists',
      );
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.password, salt);
    const isAdmin = isConfiguredAdminEmail(normalizedEmail, this.configService);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        name: dto.name?.trim() || null,
        passwordHash,
        role: isAdmin ? 'ADMIN' : 'USER',
        tier: 'FREE',
      },
    });

    const accessToken = this.generateToken(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: this.resolveRole(user.email, user.role),
        tier: this.resolveTier(user.tier),
      },
      accessToken,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
      include: { careerProfile: true },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = this.generateToken(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: this.resolveRole(user.email, user.role),
        tier: this.resolveTier(user.tier),
        hasProfile: !!user.careerProfile,
      },
      accessToken,
    };
  }

  async syncOAuthUser(dto: OAuthSyncDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.toLowerCase().trim();

    // Check if account already linked
    const existingAccount = await this.prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: dto.provider,
          providerAccountId: dto.providerAccountId,
        },
      },
      include: {
        user: {
          include: { careerProfile: true },
        },
      },
    });

    if (existingAccount) {
      const accessToken = this.generateToken(existingAccount.user);
      return {
        user: {
          id: existingAccount.user.id,
          email: existingAccount.user.email,
          name: existingAccount.user.name,
          image: existingAccount.user.image,
          role: this.resolveRole(
            existingAccount.user.email,
            existingAccount.user.role,
          ),
          tier: this.resolveTier(existingAccount.user.tier),
          hasProfile: !!existingAccount.user.careerProfile,
        },
        accessToken,
      };
    }

    // Link or create user
    let user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { careerProfile: true },
    });

    if (!user) {
      const isAdmin = isConfiguredAdminEmail(
        normalizedEmail,
        this.configService,
      );
      user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          name: dto.name?.trim() || null,
          image: dto.image || null,
          role: isAdmin ? 'ADMIN' : 'USER',
          tier: 'FREE',
        },
        include: { careerProfile: true },
      });
    }

    // Link account
    await this.prisma.account.create({
      data: {
        userId: user.id,
        provider: dto.provider,
        providerAccountId: dto.providerAccountId,
        type: 'oauth',
      },
    });

    const accessToken = this.generateToken(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: this.resolveRole(user.email, user.role),
        tier: this.resolveTier(user.tier),
        hasProfile: !!user.careerProfile,
      },
      accessToken,
    };
  }
}
