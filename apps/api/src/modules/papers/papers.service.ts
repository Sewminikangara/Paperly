import { Injectable } from '@nestjs/common';
import type { Paginated, PaperDetail, PaperQuery, PaperSummary, SignedUrl } from '@paperly/shared';
import { fileAccessSchema } from '@paperly/shared';
import { DataSource } from 'typeorm';
import type { z } from 'zod';
import { notFound } from '../../common/errors.js';
import { paginated } from '../../common/pagination.js';
import type { Principal, RequestContext } from '../../common/request-context.js';
import { Bookmark, Download, Paper, PaperFile } from '../../database/entities/index.js';
import { AuditService } from '../audit/audit.service.js';
import { FileService } from './file.service.js';
import { applySearch, joinSummary } from './paper-search.js';
import { visiblePapersSql } from './paper-visibility.js';
import { toSummary } from './paper.mapper.js';

/** What readers can do: search, open and download published papers. */
@Injectable()
export class PapersService {
  constructor(
    private readonly db: DataSource,
    private readonly files: FileService,
    private readonly audit: AuditService,
  ) {}

  async search(query: PaperQuery, user: Principal | null): Promise<Paginated<PaperSummary>> {
    const qb = this.db.manager
      .createQueryBuilder(Paper, 'paper')
      .where(visiblePapersSql('paper', user));
    const [papers, total] = await applySearch(joinSummary(qb), query).getManyAndCount();
    return paginated(papers.map(toSummary), total, query);
  }

  async bySlug(slug: string, user: Principal | null): Promise<PaperDetail> {
    const paper = await joinSummary(this.db.manager.createQueryBuilder(Paper, 'paper'))
      .where(visiblePapersSql('paper', user))
      .andWhere('paper.slug = :slug', { slug })
      .getOne();
    if (!paper) throw notFound('Paper');
    const [file, isBookmarked] = await Promise.all([
      this.db.manager.findOneBy(PaperFile, { paperId: paper.id, kind: 'question_paper' }),
      user ? this.db.manager.existsBy(Bookmark, { userId: user.id, paperId: paper.id }) : null,
    ]);
    return {
      ...toSummary(paper),
      description: paper.description,
      fileSize: file?.size ?? null,
      isBookmarked,
    };
  }

  /** Throws the same "not found" for missing and hidden papers. */
  async requireVisible(id: string, user: Principal): Promise<Paper> {
    const paper = await this.db.manager
      .createQueryBuilder(Paper, 'paper')
      .leftJoinAndSelect('paper.markingScheme', 'markingScheme')
      .where(visiblePapersSql('paper', user))
      .andWhere('paper.id = :id', { id })
      .getOne();
    if (!paper) throw notFound('Paper');
    return paper;
  }

  async access(
    id: string,
    { kind, disposition }: z.output<typeof fileAccessSchema>,
    user: Principal,
    ctx: RequestContext,
  ): Promise<SignedUrl> {
    const paper = await this.requireVisible(id, user);
    if (kind === 'marking_scheme' && !paper.markingScheme?.releasedAt)
      throw notFound('Marking scheme');
    const file = await this.db.manager.findOneBy(PaperFile, { paperId: id, kind });
    if (!file) throw notFound('File');

    if (disposition === 'attachment') {
      await this.db.transaction(async (manager) => {
        await manager.insert(Download, { userId: user.id, paperId: id, fileId: file.id, kind });
        await this.audit.record(
          ctx,
          {
            action: 'file.downloaded',
            entityType: 'paper',
            entityId: id,
            metadata: { kind, fileId: file.id },
          },
          manager,
        );
      });
    }
    const suffix = kind === 'marking_scheme' ? '-marking-scheme' : '';
    return this.files.signedUrl(file, `${paper.slug}${suffix}.pdf`, disposition);
  }
}
