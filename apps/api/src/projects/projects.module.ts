import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectExtrasController } from './project-extras.controller';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({ imports: [AuthModule], controllers: [ProjectsController, ProjectExtrasController], providers: [ProjectsService] })
export class ProjectsModule {}
