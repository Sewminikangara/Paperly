import {
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  type ActivityItem,
  activityItemSchema,
  type Paginated,
  type Pagination,
  paginationSchema,
  uuidSchema,
} from '@paperly/shared';
import { DataSource, type EntityTarget, In } from 'typeorm';
import { Endpoint } from '../../common/endpoint.js';
import { pageArgs, paginated } from '../../common/pagination.js';
import { Me, type Principal } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { Bookmark, Download, Paper, PaperView } from '../../database/entities/index.js';
import { joinSummary } from '../papers/paper-search.js';
import { visiblePapersSql } from '../papers/paper-visibility.js';
import { toSummary } from '../papers/paper.mapper.js';
import { PapersModule } from '../papers/papers.module.js';
import { PapersService } from '../papers/papers.service.js';

type Activity = Bookmark | PaperView | Download;

/** A student's own bookmarks, viewing history and downloads. Always scoped to the caller. */
@Injectable()
export class LibraryService {
  constructor(
    private readonly db: DataSource,
    private readonly papers: PapersService,
  ) {}

  async addBookmark(user: Principal, paperId: string): Promise<void> {
    await this.papers.requireVisible(paperId, user);
    await this.db.manager
      .createQueryBuilder()
      .insert()
      .into(Bookmark)
      .values({ userId: user.id, paperId })
      .orIgnore()
      .execute();
  }

  async removeBookmark(user: Principal, paperId: string): Promise<void> {
    await this.db.manager.delete(Bookmark, { userId: user.id, paperId });
  }

  async recordView(user: Principal, paperId: string): Promise<void> {
    await this.papers.requireVisible(paperId, user);
    await this.db.manager.upsert(PaperView, { userId: user.id, paperId, viewedAt: new Date() }, [
      'userId',
      'paperId',
    ]);
  }

  async list(
    entity: EntityTarget<Activity>,
    user: Principal,
    page: Pagination,
  ): Promise<Paginated<ActivityItem>> {
    const time = entity === PaperView ? 'viewedAt' : 'createdAt';
    const [rows, total] = await this.db.manager.findAndCount(entity, {
      where: { userId: user.id },
      relations: { paper: true },
      order: { [time]: 'DESC', id: 'DESC' } as object,
      withDeleted: true,
      ...pageArgs(page),
    });
    const visible = await this.visiblePapers(
      rows.map((row) => row.paperId),
      user,
    );
    const items = rows.map((row): ActivityItem => ({
      id: row.id,
      occurredAt: ('viewedAt' in row ? row.viewedAt : row.createdAt).toISOString(),
      ...('kind' in row && { kind: row.kind }),
      paper: visible.get(row.paperId) ?? null,
      paperTitle: row.paper.title,
    }));
    return paginated(items, total, page);
  }

  private async visiblePapers(ids: string[], user: Principal) {
    if (!ids.length) return new Map<string, ReturnType<typeof toSummary>>();
    const papers = await joinSummary(this.db.manager.createQueryBuilder(Paper, 'paper'))
      .where(visiblePapersSql('paper', user))
      .andWhere({ id: In(ids) })
      .getMany();
    return new Map(papers.map((paper) => [paper.id, toSummary(paper)]));
  }
}

const listing = (summary: string) =>
  Endpoint({
    summary,
    access: 'authenticated',
    query: paginationSchema,
    response: activityItemSchema,
    paginated: true,
  });

@ApiTags('Library')
@Controller()
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get('bookmarks')
  @listing('Your bookmarks')
  bookmarks(@Me() user: Principal, @Query(zod(paginationSchema)) page: Pagination) {
    return this.library.list(Bookmark, user, page);
  }

  @Put('bookmarks/:paperId')
  @Endpoint({ summary: 'Bookmark a paper', access: 'authenticated' })
  async add(@Me() user: Principal, @Param('paperId', zod(uuidSchema)) paperId: string) {
    await this.library.addBookmark(user, paperId);
  }

  @Delete('bookmarks/:paperId')
  @Endpoint({ summary: 'Remove a bookmark', access: 'authenticated' })
  async remove(@Me() user: Principal, @Param('paperId', zod(uuidSchema)) paperId: string) {
    await this.library.removeBookmark(user, paperId);
  }

  @Get('downloads')
  @listing('Your download history')
  downloads(@Me() user: Principal, @Query(zod(paginationSchema)) page: Pagination) {
    return this.library.list(Download, user, page);
  }

  @Get('views')
  @listing('Papers you viewed recently')
  views(@Me() user: Principal, @Query(zod(paginationSchema)) page: Pagination) {
    return this.library.list(PaperView, user, page);
  }

  @Post('papers/:id/views')
  @Endpoint({ summary: 'Record that you opened a paper', access: 'authenticated' })
  async view(@Me() user: Principal, @Param('id', zod(uuidSchema)) id: string) {
    await this.library.recordView(user, id);
  }
}

@Module({
  imports: [PapersModule],
  controllers: [LibraryController],
  providers: [LibraryService],
})
export class LibraryModule {}
