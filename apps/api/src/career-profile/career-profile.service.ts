import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { CreateCareerProfileDto } from './dto/create-career-profile.dto.js';
import { UpdateCareerProfileDto } from './dto/update-career-profile.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CareerProfileService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeProfile<T extends { yearsOfExperience: unknown }>(profile: T) {
    return {
      ...profile,
      yearsOfExperience: Number(profile.yearsOfExperience),
    };
  }

  async create(userId: string, createCareerProfileDto: CreateCareerProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(`User with ID "${userId}" not found`);
    }

    const existing = await this.prisma.careerProfile.findUnique({
      where: { userId },
    });
    if (existing) {
      throw new ConflictException(
        `Career profile already exists for user "${userId}"`,
      );
    }

    const created = await this.prisma.careerProfile.create({
      data: {
        userId,
        currentRole: createCareerProfileDto.currentRole,
        yearsOfExperience: createCareerProfileDto.yearsOfExperience,
        targetRole: createCareerProfileDto.targetRole,
        skills: createCareerProfileDto.skills ?? [],
        summary: createCareerProfileDto.summary,
        userPrompt: createCareerProfileDto.userPrompt,
        workExperience: createCareerProfileDto.workExperience as any,
        education: createCareerProfileDto.education as any,
        projects: createCareerProfileDto.projects as any,
        suggestedPaths: createCareerProfileDto.suggestedPaths as any,
      },
    });

    return this.serializeProfile(created);
  }

  async findByUserId(userId: string) {
    const profile = await this.prisma.careerProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        roadmaps: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            milestones: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });
    if (!profile) {
      throw new NotFoundException(
        `Career profile for user "${userId}" not found`,
      );
    }
    return this.serializeProfile(profile);
  }

  async update(userId: string, dto: UpdateCareerProfileDto) {
    // Ensure profile exists first
    await this.findByUserId(userId);
    const { roadmapAction, ...profile } = dto;
    const data = profile as Prisma.CareerProfileUpdateInput;

    if (roadmapAction === 'keep') {
      delete data.targetRole;
    } else if (roadmapAction === 'clear') {
      data.targetRole = null;
      data.roadmaps = { deleteMany: {} };
    }

    const updated = await this.prisma.careerProfile.update({
      where: { userId },
      data,
    });
    return this.serializeProfile(updated);
  }
}
