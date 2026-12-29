import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  type AdminFile,
  type AdminPaperDetail,
  type AdminPaperQuery,
  type AdminPaperSummary,
  type FileKind,
  type Paginated,
  type Pagination,
  type PaperInput,
  type PaperUpdateInput,
  type ReviewDecisionInput,
  type SignedUrl,
  slugify,
} from '@paperly/shared';
import { DataSource, type EntityManager, Not } from 'typeorm';
import {
  conflict,
  forbidden,
  invalidField,
  isUniqueViolation,
  notFound,
} from '../../common/errors.js';
import { pageArgs, paginated } from '../../common/pagination.js';
import type { Principal, RequestContext } from '../../common/request-context.js';
import {
  Category,
  Curriculum,
  ExaminationYear,
  Grade,
  MarkingScheme,
  Paper,
  PaperFile,
  Subject,
} from '../../database/entities/index.js';
import { AuditService } from '../audit/audit.service.js';
import { FileService } from './file.service.js';
import { applySearch, joinSummary } from './paper-search.js';
import { toAdminDetail, toAdminSummary, toFileInfo } from './paper.mapper.js';

/**
 * Editorial workflow:
 *
 *   draft/not_submitted -> pending -> approved -> published <-> archived
 *                             \-> changes_requested -> pending ...
 *
 * Published and archived papers are read-only. Editing an approved draft discards the approval, so
 * nothing reaches students without having been reviewed in its final form.
 */
@Injectable()
export class PaperAdminService {
  constructor(
    private readonly db: DataSource,
    private readonly files: FileService,
    private readonly audit: AuditService,
  ) {}

  async list(query: AdminPaperQuery): Promise<Paginated<AdminPaperSummary>> {
    const qb = joinSummary(this.db.manager.createQueryBuilder(Paper, 'paper'))
      .innerJoinAndSelect('paper.uploadedBy', 'uploadedBy')
      .innerJoinAndSelect('uploadedBy.profile', 'uploaderProfile')
      .where('paper.deleted_at IS NULL');
    const [papers, total] = await applySearch(qb, query).getManyAndCount();
    return paginated(papers.map(toAdminSummary), total, query);
  }

  async get(id: string): Promise<AdminPaperDetail> {
    const paper = await this.db.manager.findOne(Paper, {
      where: { id },
      relations: {
        subject: true,
        grade: true,
        board: true,
        curriculum: true,
        examination: true,
        examinationYear: true,
        category: true,
        markingScheme: true,
        files: { uploadedBy: { profile: true } },
        uploadedBy: { profile: true },
        reviewedBy: { profile: true },
      },
    });
    if (!paper) throw notFound('Paper');
    return toAdminDetail(paper);
  }

  async create(input: PaperInput, user: Principal, ctx: RequestContext): Promise<AdminPaperDetail> {
    const id = await this.rejectDuplicates(() =>
      this.db.transaction(async (manager) => {
        const derived = await this.resolveReferences(input, manager);
        const paper = await manager.save(
          Paper,
          manager.create(Paper, {
            ...input,
            ...derived,
            slug: `${slugify(input.title) || 'paper'}-${randomBytes(4).toString('hex')}`,
            uploadedById: user.id,
          }),
        );
        await this.log(ctx, 'paper.created', paper.id, { title: paper.title }, manager);
        return paper.id;
      }),
    );
    return this.get(id);
  }

  async update(
    id: string,
    input: PaperUpdateInput,
    ctx: RequestContext,
  ): Promise<AdminPaperDetail> {
    const { version, ...fields } = input;
    await this.rejectDuplicates(() =>
      this.change(id, ctx, 'paper.updated', async (paper, manager) => {
        this.requireDraft(paper);
        if (paper.version !== version)
          throw conflict('Someone else changed this paper. Reload the page to see their version.');
        Object.assign(paper, fields, await this.resolveReferences(input, manager));
        this.discardReview(paper);
      }),
    );
    return this.get(id);
  }

  async submit(id: string, ctx: RequestContext): Promise<AdminPaperDetail> {
    await this.change(id, ctx, 'paper.submitted', async (paper, manager) => {
      this.requireDraft(paper);
      if (paper.reviewStatus === 'pending' || paper.reviewStatus === 'approved')
        throw conflict('This paper has already been submitted.', 'INVALID_STATE');
      await this.requireQuestionPaper(paper, manager);
      paper.reviewStatus = 'pending';
    });
    return this.get(id);
  }

  async review(id: string, input: ReviewDecisionInput, user: Principal, ctx: RequestContext) {
    const approved = input.decision === 'approve';
    const action = approved ? 'paper.approved' : 'paper.changes_requested';
    await this.change(id, ctx, action, (paper) => {
      if (paper.reviewStatus !== 'pending')
        throw conflict('This paper is not waiting for review.', 'INVALID_STATE');
      if (paper.uploadedById === user.id && user.role !== 'super_administrator')
        throw forbidden('Someone other than the uploader must review this paper.');
      paper.reviewStatus = approved ? 'approved' : 'changes_requested';
      paper.reviewNotes = input.notes;
      paper.reviewedById = user.id;
      paper.reviewedAt = new Date();
    });
    return this.get(id);
  }

  async publish(id: string, ctx: RequestContext): Promise<AdminPaperDetail> {
    await this.change(id, ctx, 'paper.published', async (paper, manager) => {
      if (paper.status === 'published')
        throw conflict('This paper is already published.', 'INVALID_STATE');
      if (paper.reviewStatus !== 'approved')
        throw conflict('A paper must be approved before it is published.', 'INVALID_STATE');
      await this.requireQuestionPaper(paper, manager);
      paper.status = 'published';
      paper.publishedAt = new Date();
    });
    return this.get(id);
  }

  /** `archived` hides a paper for good; `draft` hides it so that it can be edited again. */
  async withdraw(id: string, status: 'archived' | 'draft', ctx: RequestContext) {
    const action = status === 'archived' ? 'paper.archived' : 'paper.returned_to_draft';
    await this.change(id, ctx, action, (paper) => {
      if (paper.status === status || paper.status === 'draft')
        throw conflict(`This paper is ${paper.status} already.`, 'INVALID_STATE');
      paper.status = status;
      paper.publishedAt = null;
    });
    return this.get(id);
  }

  async remove(id: string, ctx: RequestContext): Promise<void> {
    await this.change(id, ctx, 'paper.deleted', async (paper, manager) => {
      if (paper.status === 'published')
        throw conflict(
          'Archive the paper or return it to draft before deleting it.',
          'INVALID_STATE',
        );
      await manager.delete(MarkingScheme, { paperId: id });
      await manager.softDelete(PaperFile, { paperId: id });
      paper.deletedAt = new Date();
    });
    await this.files.purgeDeleted(id);
  }

  async attachFile(
    id: string,
    kind: FileKind,
    upload: Express.Multer.File | undefined,
    user: Principal,
    ctx: RequestContext,
  ): Promise<AdminPaperDetail> {
    this.requireDraft(await this.find(id, this.db.manager)); // Fail before doing expensive work.
    const stored = await this.files.store(upload);
    try {
      await this.change(id, ctx, 'file.uploaded', async (paper, manager) => {
        this.requireDraft(paper);
        await this.rejectDuplicateFile(id, kind, stored.sha256, manager);
        if (kind === 'marking_scheme') await manager.delete(MarkingScheme, { paperId: id });
        await manager.softDelete(PaperFile, { paperId: id, kind });
        const file = await manager.save(
          PaperFile,
          manager.create(PaperFile, { ...stored, paperId: id, kind, uploadedById: user.id }),
        );
        if (kind === 'marking_scheme')
          await manager.insert(MarkingScheme, { paperId: id, fileId: file.id });
        this.discardReview(paper);
        return { kind, fileId: file.id, sha256: stored.sha256, scanStatus: stored.scanStatus };
      });
    } catch (error) {
      await this.files.discard(stored.storageKey);
      throw error;
    }
    await this.files.purgeDeleted(id);
    return this.get(id);
  }

  async removeFile(id: string, kind: FileKind, ctx: RequestContext): Promise<AdminPaperDetail> {
    await this.change(id, ctx, 'file.deleted', async (paper, manager) => {
      this.requireDraft(paper);
      if (kind === 'marking_scheme') await manager.delete(MarkingScheme, { paperId: id });
      const result = await manager.softDelete(PaperFile, { paperId: id, kind });
      if (!result.affected) throw notFound('File');
      this.discardReview(paper);
      return { kind };
    });
    await this.files.purgeDeleted(id);
    return this.get(id);
  }

  /** Releasing is independent of publication, so answers can follow after an exam. */
  async releaseMarkingScheme(id: string, released: boolean, ctx: RequestContext) {
    const action = released ? 'marking_scheme.released' : 'marking_scheme.withheld';
    await this.change(id, ctx, action, async (paper, manager) => {
      if (paper.reviewStatus !== 'approved')
        throw conflict('Approve the paper before releasing its marking scheme.', 'INVALID_STATE');
      const result = await manager.update(
        MarkingScheme,
        { paperId: id },
        { releasedAt: released ? new Date() : null },
      );
      if (!result.affected) throw notFound('Marking scheme');
    });
    return this.get(id);
  }

  async preview(id: string, kind: FileKind, ctx: RequestContext): Promise<SignedUrl> {
    const paper = await this.find(id, this.db.manager);
    const file = await this.db.manager.findOneBy(PaperFile, { paperId: id, kind });
    if (!file) throw notFound('File');
    await this.log(ctx, 'file.previewed', id, { kind, fileId: file.id });
    return this.files.signedUrl(file, `${paper.slug}.pdf`, 'inline');
  }

  async listFiles(query: Pagination): Promise<Paginated<AdminFile>> {
    const [files, total] = await this.db.manager.findAndCount(PaperFile, {
      relations: { paper: true, uploadedBy: { profile: true } },
      order: { createdAt: 'DESC', id: 'DESC' },
      ...pageArgs(query),
    });
    const data = files.map((file) => ({
      ...toFileInfo(file),
      paper: { id: file.paper.id, title: file.paper.title },
    }));
    return paginated(data, total, query);
  }

  /** Runs a change on a row-locked paper and records it in the same transaction. */
  private async change(
    id: string,
    ctx: RequestContext,
    action: string,
    work: (
      paper: Paper,
      manager: EntityManager,
    ) => void | Record<string, unknown> | Promise<void | Record<string, unknown>>,
  ): Promise<void> {
    await this.db.transaction(async (manager) => {
      const paper = await this.find(id, manager, true);
      const metadata = await work(paper, manager);
      await manager.save(Paper, paper);
      await this.log(ctx, action, id, { title: paper.title, ...metadata }, manager);
    });
  }

  private async find(id: string, manager: EntityManager, lock = false): Promise<Paper> {
    const paper = await manager.findOne(Paper, {
      where: { id },
      ...(lock && { lock: { mode: 'pessimistic_write' as const } }),
    });
    if (!paper) throw notFound('Paper');
    return paper;
  }

  private requireDraft(paper: Paper): void {
    if (paper.status !== 'draft')
      throw conflict(
        `This paper is ${paper.status}. Return it to draft to edit it.`,
        'INVALID_STATE',
      );
  }

  private discardReview(paper: Paper): void {
    paper.reviewStatus = 'not_submitted';
    paper.reviewedById = null;
    paper.reviewedAt = null;
    // Notes stay visible so the editor can still see what was asked for.
  }

  private async requireQuestionPaper(paper: Paper, manager: EntityManager): Promise<void> {
    if (!(await manager.existsBy(PaperFile, { paperId: paper.id, kind: 'question_paper' })))
      throw conflict('Upload the question paper PDF first.', 'INVALID_STATE');
  }

  /** Checks that all references exist and agree, and derives the board and examination. */
  private async resolveReferences(input: PaperInput, manager: EntityManager) {
    const year = await manager.findOne(ExaminationYear, {
      where: { id: input.examinationYearId },
      relations: { examination: true },
    });
    if (!year) throw invalidField('examinationYearId', 'Choose an examination year');
    const curriculum = await manager.findOneBy(Curriculum, { id: input.curriculumId });
    if (!curriculum) throw invalidField('curriculumId', 'Choose a curriculum');
    if (curriculum.boardId !== year.examination.boardId)
      throw invalidField('curriculumId', 'This curriculum belongs to a different board');
    if (!(await manager.existsBy(Subject, { id: input.subjectId })))
      throw invalidField('subjectId', 'Choose a subject');
    if (!(await manager.existsBy(Grade, { id: input.gradeId })))
      throw invalidField('gradeId', 'Choose a grade');
    if (!(await manager.existsBy(Category, { id: input.categoryId })))
      throw invalidField('categoryId', 'Choose a category');
    return { boardId: year.examination.boardId, examinationId: year.examinationId };
  }

  private async rejectDuplicates<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (isUniqueViolation(error, 'uq_papers_identity'))
        throw conflict(
          'A paper with the same subject, grade, curriculum, examination year, category, language and paper code already exists.',
          'DUPLICATE_PAPER',
        );
      throw error;
    }
  }

  private async rejectDuplicateFile(
    paperId: string,
    kind: FileKind,
    hash: string,
    manager: EntityManager,
  ): Promise<void> {
    const duplicate = await manager.findOne(PaperFile, {
      where: [
        { sha256: hash, paperId: Not(paperId) },
        { sha256: hash, kind: Not(kind) },
      ],
      relations: { paper: true },
    });
    if (duplicate)
      throw conflict(
        `This exact file is already used by "${duplicate.paper.title}".`,
        'DUPLICATE_FILE',
      );
  }

  private log(
    ctx: RequestContext,
    action: string,
    id: string,
    metadata: Record<string, unknown>,
    manager?: EntityManager,
  ) {
    return this.audit.record(ctx, { action, entityType: 'paper', entityId: id, metadata }, manager);
  }
}
