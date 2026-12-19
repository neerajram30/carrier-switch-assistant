import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsArray, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { AuthGuard } from '../common/auth/auth.guard.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { RoadmapService } from './roadmap.service.js';

export class SelectCareerPathDto {
  @IsString()
  @IsNotEmpty()
  pathId: string;

  @IsString()
  @IsOptional()
  title?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  bridgeSkills?: string[];
}

export class SaveMissionStepDto {
  @IsIn([true, false])
  complete: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  values?: string[];
}

@Controller()
@UseGuards(AuthGuard)
export class RoadmapController {
  constructor(private readonly roadmapService: RoadmapService) {}

  @Get('career-paths')
  getCareerPaths(@CurrentUser('id') userId: string) {
    return this.roadmapService.getCareerPaths(userId);
  }

  @Post('career-paths/select')
  selectCareerPath(
    @CurrentUser('id') userId: string,
    @Body() dto: SelectCareerPathDto,
  ) {
    return this.roadmapService.selectCareerPath(
      userId,
      dto.pathId,
      dto.title,
      dto.bridgeSkills,
    );
  }

  @Get('roadmap')
  async getRoadmap(
    @CurrentUser('id') userId: string,
    @Query('roadmapId') roadmapId?: string,
  ) {
    const roadmap = await this.roadmapService.getRoadmap(userId, roadmapId);
    return roadmap ?? { milestones: [], roadmaps: [], totalActive: 0 };
  }

  @Patch('roadmap/milestones/:id/toggle')
  toggleMilestone(
    @CurrentUser('id') userId: string,
    @Param('id') milestoneId: string,
  ) {
    return this.roadmapService.toggleMilestone(userId, milestoneId);
  }

  @Patch('roadmap/milestones/:milestoneId/tasks/:taskId/toggle')
  toggleDailyTask(
    @CurrentUser('id') userId: string,
    @Param('milestoneId') milestoneId: string,
    @Param('taskId') taskId: string,
  ) {
    return this.roadmapService.toggleDailyTask(userId, milestoneId, taskId);
  }

  @Patch('roadmap/milestones/:milestoneId/tasks/:taskId/steps/:stepId')
  saveMissionStep(
    @CurrentUser('id') userId: string,
    @Param('milestoneId') milestoneId: string,
    @Param('taskId') taskId: string,
    @Param('stepId') stepId: string,
    @Body() dto: SaveMissionStepDto,
  ) {
    return this.roadmapService.saveMissionStep(
      userId,
      milestoneId,
      taskId,
      stepId,
      dto.complete,
      dto.values ?? [],
    );
  }

  @Get('roadmap/activity')
  getActivityLogs(
    @CurrentUser('id') userId: string,
  ) {
    return this.roadmapService.getActivityLogs(userId);
  }

  @Get('roadmap/practice')
  getPractice(
    @CurrentUser('id') userId: string,
    @Query('timeZone') timeZone?: string,
    @Query('goal') goal?: string,
    @Query('goalHistory') goalHistory?: string,
  ) {
    return this.roadmapService.getPractice(userId, timeZone, goal, goalHistory);
  }
}
