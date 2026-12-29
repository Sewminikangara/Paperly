import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Module,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  adminFileSchema,
  adminPaperDetailSchema,
  type AdminPaperQuery,
  adminPaperQuerySchema,
  adminPaperSummarySchema,
  FILE_KINDS,
  fileAccessSchema,
  type FileKind,
  type MarkingSchemeReleaseInput,
  markingSchemeReleaseSchema,
  type Pagination,
  paginationSchema,
  paperDetailSchema,
  type PaperInput,
  paperInputSchema,
  type PaperQuery,
  paperQuerySchema,
  paperSummarySchema,
  type PaperUpdateInput,
  paperUpdateSchema,
  type ReviewDecisionInput,
  reviewDecisionSchema,
  signedUrlSchema,
  slugSchema,
  uuidSchema,
} from '@paperly/shared';
import { z } from 'zod';
import { Endpoint } from '../../common/endpoint.js';
import { Ctx, Me, type Principal, type RequestContext } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { getEnv } from '../../config/env.js';
import { FileService } from './file.service.js';
import { PaperAdminService } from './paper-admin.service.js';
import { PapersService } from './papers.service.js';

const fileKindSchema = z.enum(FILE_KINDS);

@ApiTags('Papers')
@Controller('papers')
export class PapersController {
  constructor(private readonly papers: PapersService) {}

  @Get()
  @Endpoint({
    summary: 'Search and filter published papers',
    access: 'public',
    query: paperQuerySchema,
    response: paperSummarySchema,
    paginated: true,
  })
  search(@Query(zod(paperQuerySchema)) query: PaperQuery, @Ctx() ctx: RequestContext) {
    return this.papers.search(query, ctx.user);
  }

  @Get(':slug')
  @Endpoint({ summary: 'Paper details', access: 'public', response: paperDetailSchema })
  async detail(@Param('slug', zod(slugSchema)) slug: string, @Ctx() ctx: RequestContext) {
    return { data: await this.papers.bySlug(slug, ctx.user) };
  }

  @Post(':id/file-access')
  @Endpoint({
    summary: 'Get a short-lived link to view (inline) or download (attachment) a PDF',
    access: 'authenticated',
    body: fileAccessSchema,
    response: signedUrlSchema,
  })
  async access(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(fileAccessSchema)) body: z.output<typeof fileAccessSchema>,
    @Me() user: Principal,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.access(id, body, user, ctx) };
  }
}

const detail = adminPaperDetailSchema;

@ApiTags('Administration: papers')
@Controller('admin')
export class PaperAdminController {
  constructor(private readonly papers: PaperAdminService) {}

  @Get('papers')
  @Endpoint({
    summary: 'List papers in any state',
    access: ['papers.manage', 'papers.review'],
    query: adminPaperQuerySchema,
    response: adminPaperSummarySchema,
    paginated: true,
  })
  list(@Query(zod(adminPaperQuerySchema)) query: AdminPaperQuery) {
    return this.papers.list(query);
  }

  @Post('papers')
  @Endpoint({
    summary: 'Create a draft paper',
    access: ['papers.manage'],
    body: paperInputSchema,
    response: detail,
    status: 201,
  })
  async create(
    @Body(zod(paperInputSchema)) body: PaperInput,
    @Me() user: Principal,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.create(body, user, ctx) };
  }

  @Get('papers/:id')
  @Endpoint({
    summary: 'Paper with files and review state',
    access: ['papers.manage', 'papers.review'],
    response: detail,
  })
  async get(@Param('id', zod(uuidSchema)) id: string) {
    return { data: await this.papers.get(id) };
  }

  @Put('papers/:id')
  @Endpoint({
    summary: 'Edit a draft; discards any existing approval',
    access: ['papers.manage'],
    body: paperUpdateSchema,
    response: detail,
  })
  async update(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(paperUpdateSchema)) body: PaperUpdateInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.update(id, body, ctx) };
  }

  @Delete('papers/:id')
  @Endpoint({
    summary: 'Delete an unpublished paper and purge its files',
    access: ['papers.delete'],
  })
  async remove(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    await this.papers.remove(id, ctx);
  }

  @Post('papers/:id/submit')
  @Endpoint({ summary: 'Submit for review', access: ['papers.manage'], response: detail })
  async submit(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.papers.submit(id, ctx) };
  }

  @Post('papers/:id/review')
  @Endpoint({
    summary: 'Approve or request changes',
    access: ['papers.review'],
    body: reviewDecisionSchema,
    response: detail,
  })
  async review(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(reviewDecisionSchema)) body: ReviewDecisionInput,
    @Me() user: Principal,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.review(id, body, user, ctx) };
  }

  @Post('papers/:id/publish')
  @Endpoint({ summary: 'Publish an approved paper', access: ['papers.publish'], response: detail })
  async publish(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.papers.publish(id, ctx) };
  }

  @Post('papers/:id/archive')
  @Endpoint({ summary: 'Archive a published paper', access: ['papers.publish'], response: detail })
  async archive(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.papers.withdraw(id, 'archived', ctx) };
  }

  @Post('papers/:id/return-to-draft')
  @Endpoint({
    summary: 'Withdraw a published or archived paper for editing',
    access: ['papers.publish'],
    response: detail,
  })
  async unpublish(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.papers.withdraw(id, 'draft', ctx) };
  }

  @Put('papers/:id/files/:kind')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @Endpoint({
    summary: 'Upload or replace a PDF',
    access: ['papers.manage'],
    response: detail,
    status: HttpStatus.OK,
  })
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  async upload(
    @Param('id', zod(uuidSchema)) id: string,
    @Param('kind', zod(fileKindSchema)) kind: FileKind,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Me() user: Principal,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.attachFile(id, kind, file, user, ctx) };
  }

  @Delete('papers/:id/files/:kind')
  @Endpoint({ summary: 'Remove a PDF', access: ['papers.manage'], response: detail })
  async removeFile(
    @Param('id', zod(uuidSchema)) id: string,
    @Param('kind', zod(fileKindSchema)) kind: FileKind,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.removeFile(id, kind, ctx) };
  }

  @Post('papers/:id/files/:kind/preview')
  @Endpoint({
    summary: 'Get a short-lived link to preview a PDF in any state',
    access: ['papers.manage', 'papers.review'],
    response: signedUrlSchema,
  })
  async preview(
    @Param('id', zod(uuidSchema)) id: string,
    @Param('kind', zod(fileKindSchema)) kind: FileKind,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.preview(id, kind, ctx) };
  }

  @Patch('papers/:id/marking-scheme')
  @Endpoint({
    summary: 'Release or withhold the marking scheme',
    access: ['papers.publish'],
    body: markingSchemeReleaseSchema,
    response: detail,
  })
  async release(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(markingSchemeReleaseSchema)) body: MarkingSchemeReleaseInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.papers.releaseMarkingScheme(id, body.released, ctx) };
  }

  @Get('files')
  @Endpoint({
    summary: 'All stored files',
    access: ['files.read'],
    query: paginationSchema,
    response: adminFileSchema,
    paginated: true,
  })
  files(@Query(zod(paginationSchema)) query: Pagination) {
    return this.papers.listFiles(query);
  }
}

@Module({
  controllers: [PapersController, PaperAdminController],
  providers: [PapersService, PaperAdminService, FileService],
  exports: [PapersService, FileService],
})
export class PapersModule {}
