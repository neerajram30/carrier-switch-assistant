import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../common/auth/auth.guard.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import type { CurrentUser as ICurrentUser } from '../common/auth/current-user.interface.js';
import { CompleteResumeUploadDto } from './dto/complete-upload.dto.js';
import { CreateUploadIntentDto } from './dto/create-upload-intent.dto.js';
import { ResumeProcessingService } from './resume-processing.service.js';
import { ResumeService } from './resume.service.js';

@Controller('resumes')
@UseGuards(AuthGuard)
export class ResumeController {
  constructor(
    private readonly resumeService: ResumeService,
    private readonly resumeProcessingService: ResumeProcessingService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  listResumes(@CurrentUser() user: ICurrentUser) {
    return this.resumeService.listResumes(user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteResume(@CurrentUser() user: ICurrentUser, @Param('id') resumeId: string) {
    return this.resumeService.deleteResume(user, resumeId);
  }

  @Post('upload-intent')
  createUploadIntent(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateUploadIntentDto,
  ) {
    return this.resumeService.createUploadIntent(user, dto);
  }

  @Post(':id/complete')
  completeUpload(
    @CurrentUser() user: ICurrentUser,
    @Param('id') resumeId: string,
    @Body() dto: CompleteResumeUploadDto,
  ) {
    return this.resumeService.completeUpload(user, resumeId, dto);
  }

  @Post('analyze-prompt')
  analyzePrompt(
    @CurrentUser() user: ICurrentUser,
    @Body() body: { prompt: string },
  ) {
    return this.resumeProcessingService.analyzePrompt(user, body.prompt);
  }

  @Post(':id/process')
  processResume(
    @CurrentUser() user: ICurrentUser,
    @Param('id') resumeId: string,
    @Body() body?: { userPrompt?: string },
  ) {
    if (body?.userPrompt) {
      return this.resumeProcessingService.processResume(
        user,
        resumeId,
        body.userPrompt,
      );
    }
    return this.resumeProcessingService.processResume(user, resumeId);
  }

  @Get(':id')
  getResume(
    @CurrentUser() user: ICurrentUser,
    @Param('id') resumeId: string,
  ) {
    return this.resumeProcessingService.getResume(user, resumeId);
  }
}
