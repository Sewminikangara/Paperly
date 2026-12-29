import { Injectable } from '@nestjs/common';
import type {
  Examination as ExaminationDto,
  ExaminationYearInput,
  TaxonomyQuery,
} from '@paperly/shared';
import { DataSource, type EntityManager, type EntityTarget } from 'typeorm';
import {
  conflict,
  invalidField,
  isForeignKeyViolation,
  isUniqueViolation,
  notFound,
} from '../../common/errors.js';
import { can, type RequestContext } from '../../common/request-context.js';
import {
  Category,
  Curriculum,
  EducationalBoard,
  Examination,
  ExaminationYear,
  Grade,
  Subject,
  type TaxonomyEntity,
} from '../../database/entities/index.js';
import { AuditService } from '../audit/audit.service.js';
import { visiblePapersSql } from '../papers/paper-visibility.js';

/** `column` is the papers column that references the dimension. */
const DIMENSIONS = {
  subject: { entity: Subject, column: 'subject_id', label: 'Subject' },
  grade: { entity: Grade, column: 'grade_id', label: 'Grade' },
  board: { entity: EducationalBoard, column: 'board_id', label: 'Board' },
  curriculum: { entity: Curriculum, column: 'curriculum_id', label: 'Curriculum' },
  examination: { entity: Examination, column: 'examination_id', label: 'Examination' },
  category: { entity: Category, column: 'category_id', label: 'Category' },
} as const satisfies Record<
  string,
  { entity: EntityTarget<TaxonomyEntity>; column: string; label: string }
>;
export type Dimension = keyof typeof DIMENSIONS;

type Input = Partial<TaxonomyEntity> & { boardId?: string };

const yearDto = ({ id, year, session }: ExaminationYear) => ({ id, year, session });

@Injectable()
export class TaxonomyService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AuditService,
  ) {}

  async list(dimension: Dimension, query: TaxonomyQuery, ctx: RequestContext) {
    const { entity, column } = DIMENSIONS[dimension];
    const isStaff = can(ctx.user, 'taxonomy.manage') || can(ctx.user, 'papers.manage');
    const [rows, counts] = await Promise.all([
      this.db.manager.find(entity as EntityTarget<TaxonomyEntity>, {
        where: query.includeInactive && isStaff ? {} : { isActive: true },
        relations: dimension === 'examination' ? ({ years: true } as object) : {},
        order: (dimension === 'grade' ? { level: 'ASC', name: 'ASC' } : { name: 'ASC' }) as object,
      }),
      this.db.manager.query(
        `SELECT ${column} AS id, count(*)::int AS count FROM papers p
         WHERE ${visiblePapersSql('p', ctx.user)} GROUP BY ${column}`,
      ) as Promise<{ id: string; count: number }[]>,
    ]);
    const countById = new Map(counts.map((row) => [row.id, row.count]));
    return rows.map((row) => this.toDto(row, countById.get(row.id) ?? 0));
  }

  async create(dimension: Dimension, input: Input, ctx: RequestContext) {
    return this.write(dimension, 'created', ctx, async (manager, entity) => {
      const saved = await manager.save(entity, manager.create(entity, input));
      return saved.id;
    });
  }

  async update(dimension: Dimension, id: string, input: Input, ctx: RequestContext) {
    return this.write(dimension, 'updated', ctx, async (manager, entity) => {
      const existing = await manager.findOneBy(entity, { id });
      if (!existing) throw notFound(DIMENSIONS[dimension].label);
      await manager.save(entity, manager.merge(entity, existing, input));
      return id;
    });
  }

  async remove(dimension: Dimension, id: string, ctx: RequestContext): Promise<void> {
    const { entity, label } = DIMENSIONS[dimension];
    await this.guard(label, () =>
      this.db.transaction(async (manager) => {
        const target = entity as EntityTarget<TaxonomyEntity>;
        const existing = await manager.findOneBy(target, { id });
        if (!existing) throw notFound(label);
        if (dimension === 'examination')
          await manager.delete(ExaminationYear, { examinationId: id });
        await manager.delete(target, id);
        await this.audit.record(
          ctx,
          {
            action: 'taxonomy.deleted',
            entityType: dimension,
            entityId: id,
            metadata: { name: existing.name },
          },
          manager,
        );
      }),
    );
  }

  async addYear(examinationId: string, input: ExaminationYearInput, ctx: RequestContext) {
    return this.guard('Examination year', () =>
      this.db.transaction(async (manager) => {
        if (!(await manager.existsBy(Examination, { id: examinationId })))
          throw notFound('Examination');
        const saved = await manager.save(
          ExaminationYear,
          manager.create(ExaminationYear, { ...input, examinationId }),
        );
        await this.audit.record(
          ctx,
          {
            action: 'taxonomy.created',
            entityType: 'examination_year',
            entityId: saved.id,
            metadata: { ...input, examinationId },
          },
          manager,
        );
        return yearDto(saved);
      }),
    );
  }

  async removeYear(examinationId: string, id: string, ctx: RequestContext): Promise<void> {
    await this.guard('Examination year', () =>
      this.db.transaction(async (manager) => {
        const result = await manager.delete(ExaminationYear, { id, examinationId });
        if (!result.affected) throw notFound('Examination year');
        await this.audit.record(
          ctx,
          { action: 'taxonomy.deleted', entityType: 'examination_year', entityId: id },
          manager,
        );
      }),
    );
  }

  private async write(
    dimension: Dimension,
    verb: 'created' | 'updated',
    ctx: RequestContext,
    work: (manager: EntityManager, entity: EntityTarget<TaxonomyEntity>) => Promise<string>,
  ) {
    const { entity, label } = DIMENSIONS[dimension];
    const target = entity as EntityTarget<TaxonomyEntity>;
    return this.guard(label, () =>
      this.db.transaction(async (manager) => {
        const id = await work(manager, target);
        const row = await manager.findOneOrFail(target, {
          where: { id },
          relations: dimension === 'examination' ? ({ years: true } as object) : {},
        });
        await this.audit.record(
          ctx,
          {
            action: `taxonomy.${verb}`,
            entityType: dimension,
            entityId: id,
            metadata: { name: row.name },
          },
          manager,
        );
        return this.toDto(row, 0);
      }),
    );
  }

  /** Translates constraint violations into messages an editor can act on. */
  private async guard<T>(label: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (isUniqueViolation(error)) {
        if (label === 'Examination year') throw conflict('That year and session already exist.');
        throw invalidField('slug', 'This slug is already in use');
      }
      if (isForeignKeyViolation(error))
        throw conflict(
          `${label} is linked to other records, so this change is not possible. Deactivate it instead.`,
          'IN_USE',
        );
      throw error;
    }
  }

  private toDto(row: TaxonomyEntity, paperCount: number) {
    const { id, name, slug, description, isActive } = row;
    const base = { id, name, slug, description, isActive, paperCount };
    if (row instanceof Grade) return { ...base, level: row.level };
    if (row instanceof EducationalBoard) return { ...base, countryCode: row.countryCode };
    if (row instanceof Curriculum) return { ...base, boardId: row.boardId };
    if (row instanceof Examination) {
      const years = [...(row.years ?? [])]
        .sort((a, b) => b.year - a.year || a.session.localeCompare(b.session))
        .map(yearDto);
      return { ...base, boardId: row.boardId, years } satisfies ExaminationDto;
    }
    return base;
  }
}
