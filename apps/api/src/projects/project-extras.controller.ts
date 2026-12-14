import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import type { AuthedRequest } from '../auth/auth.types';
import { parse } from '../common/validation';
import { ProjectsService } from './projects.service';

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const attachment = z.object({
  name: z.string().trim().min(1).max(160).refine(name => !/[\\/\u0000-\u001f\u007f]/u.test(name), 'Tên tệp không hợp lệ.'),
  content: z.string().min(4).max(Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4).refine(value => {
    const bytes = Buffer.from(value, 'base64');
    return bytes.length > 0 && bytes.length <= MAX_ATTACHMENT_BYTES && bytes.toString('base64') === value;
  }, 'Tệp không hợp lệ hoặc quá 2 MB.'),
}).strict();
const comment = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

@Controller('api/v1/workspaces/:workspaceId')
@UseGuards(AuthGuard)
export class ProjectExtrasController {
  constructor(@Inject(ProjectsService) private readonly projects: ProjectsService) {}

  @Get('progress')
  progress(@Req() req: AuthedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string) {
    return this.projects.progress(req.user, workspaceId);
  }

  @Get('tasks/:taskId/discussion')
  discussion(@Req() req: AuthedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string) {
    return this.projects.discussion(req.user, workspaceId, taskId);
  }

  @Post('tasks/:taskId/comments')
  addComment(@Req() req: AuthedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body() input: unknown) {
    return this.projects.addComment(req.user, workspaceId, taskId, parse(comment, input).body);
  }

  @Post('tasks/:taskId/attachments')
  attach(@Req() req: AuthedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body() input: unknown) {
    const { name, content } = parse(attachment, input);
    return this.projects.attach(req.user, workspaceId, taskId, name, Buffer.from(content, 'base64'));
  }

  @Get('tasks/:taskId/attachments/:attachmentId')
  async download(@Req() req: AuthedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Param('attachmentId', ParseUUIDPipe) id: string, @Res() res: Response) {
    const file = await this.projects.download(req.user, workspaceId, taskId, id);
    res.attachment(file.name).type('application/octet-stream').send(Buffer.from(file.content));
  }
}
