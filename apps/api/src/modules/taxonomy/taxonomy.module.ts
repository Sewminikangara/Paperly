import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Post,
  Put,
  Query,
  type Type,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  boardInputSchema,
  boardSchema,
  categoryInputSchema,
  categorySchema,
  curriculumInputSchema,
  curriculumSchema,
  examinationInputSchema,
  examinationSchema,
  type ExaminationYearInput,
  examinationYearInputSchema,
  examinationYearSchema,
  gradeInputSchema,
  gradeSchema,
  subjectInputSchema,
  subjectSchema,
  type TaxonomyQuery,
  taxonomyQuerySchema,
  uuidSchema,
} from '@paperly/shared';
import { z } from 'zod';
import { Endpoint } from '../../common/endpoint.js';
import { Ctx, type RequestContext } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { type Dimension, TaxonomyService } from './taxonomy.service.js';

/** Every catalogue dimension exposes the same five routes with its own validation schemas. */
function taxonomyController(
  path: string,
  tag: string,
  dimension: Dimension,
  input: z.ZodType,
  output: z.ZodType,
): Type {
  @ApiTags(tag)
  @Controller(path)
  class TaxonomyController {
    constructor(readonly taxonomy: TaxonomyService) {}

    @Get()
    @Endpoint({
      summary: `List ${path}`,
      access: 'public',
      query: taxonomyQuerySchema,
      response: z.array(output),
    })
    async list(@Query(zod(taxonomyQuerySchema)) query: TaxonomyQuery, @Ctx() ctx: RequestContext) {
      return { data: await this.taxonomy.list(dimension, query, ctx) };
    }

    @Post()
    @Endpoint({
      summary: `Create one of the ${path}`,
      access: ['taxonomy.manage'],
      body: input,
      response: output,
      status: 201,
    })
    async create(@Body(zod(input)) body: object, @Ctx() ctx: RequestContext) {
      return { data: await this.taxonomy.create(dimension, body, ctx) };
    }

    @Put(':id')
    @Endpoint({
      summary: `Replace one of the ${path}`,
      access: ['taxonomy.manage'],
      body: input,
      response: output,
    })
    async update(
      @Param('id', zod(uuidSchema)) id: string,
      @Body(zod(input)) body: object,
      @Ctx() ctx: RequestContext,
    ) {
      return { data: await this.taxonomy.update(dimension, id, body, ctx) };
    }

    @Delete(':id')
    @Endpoint({ summary: `Delete one of the ${path} if unused`, access: ['taxonomy.manage'] })
    async remove(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
      await this.taxonomy.remove(dimension, id, ctx);
    }
  }
  // Distinct names keep OpenAPI operation ids unique.
  Object.defineProperty(TaxonomyController, 'name', {
    value: `${tag.replace(/\W/g, '')}Controller`,
  });
  return TaxonomyController;
}

@ApiTags('Examinations')
@Controller('examinations/:examinationId/years')
export class ExaminationYearsController {
  constructor(private readonly taxonomy: TaxonomyService) {}

  @Post()
  @Endpoint({
    summary: 'Add a year or sitting to an examination',
    access: ['taxonomy.manage'],
    body: examinationYearInputSchema,
    response: examinationYearSchema,
    status: 201,
  })
  async add(
    @Param('examinationId', zod(uuidSchema)) examinationId: string,
    @Body(zod(examinationYearInputSchema)) body: ExaminationYearInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.taxonomy.addYear(examinationId, body, ctx) };
  }

  @Delete(':id')
  @Endpoint({ summary: 'Remove an unused examination year', access: ['taxonomy.manage'] })
  async remove(
    @Param('examinationId', zod(uuidSchema)) examinationId: string,
    @Param('id', zod(uuidSchema)) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    await this.taxonomy.removeYear(examinationId, id, ctx);
  }
}

@Module({
  controllers: [
    taxonomyController('subjects', 'Subjects', 'subject', subjectInputSchema, subjectSchema),
    taxonomyController('grades', 'Grades', 'grade', gradeInputSchema, gradeSchema),
    taxonomyController('boards', 'Boards', 'board', boardInputSchema, boardSchema),
    taxonomyController(
      'curriculums',
      'Curriculums',
      'curriculum',
      curriculumInputSchema,
      curriculumSchema,
    ),
    taxonomyController('categories', 'Categories', 'category', categoryInputSchema, categorySchema),
    taxonomyController(
      'examinations',
      'Examinations',
      'examination',
      examinationInputSchema,
      examinationSchema,
    ),
    ExaminationYearsController,
  ],
  providers: [TaxonomyService],
})
export class TaxonomyModule {}
