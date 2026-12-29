import type { AdminPaperQuery, PaperQuery } from '@paperly/shared';
import type { SelectQueryBuilder } from 'typeorm';
import type { Paper } from '../../database/entities/index.js';

/**
 * Turns free text into a prefix-matching tsquery. Only letters, marks and digits survive and each
 * term is quoted, so user input can never contain tsquery operators.
 */
export function toTsQuery(text: string): string | null {
  const terms = text
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu)
    ?.slice(0, 10);
  return terms?.map((term) => `'${term}':*`).join(' & ') ?? null;
}

const SLUG_FILTERS = [
  'subject',
  'grade',
  'board',
  'curriculum',
  'examination',
  'category',
] as const;

/** Joins everything a paper summary needs. All joins are to-one, so LIMIT/OFFSET stay correct. */
export function joinSummary(qb: SelectQueryBuilder<Paper>): SelectQueryBuilder<Paper> {
  return qb
    .innerJoinAndSelect('paper.subject', 'subject')
    .innerJoinAndSelect('paper.grade', 'grade')
    .innerJoinAndSelect('paper.board', 'board')
    .innerJoinAndSelect('paper.curriculum', 'curriculum')
    .innerJoinAndSelect('paper.examination', 'examination')
    .innerJoinAndSelect('paper.examinationYear', 'examinationYear')
    .innerJoinAndSelect('paper.category', 'category')
    .leftJoinAndSelect('paper.markingScheme', 'markingScheme');
}

export function applySearch(
  qb: SelectQueryBuilder<Paper>,
  query: PaperQuery & Partial<AdminPaperQuery>,
): SelectQueryBuilder<Paper> {
  for (const name of SLUG_FILTERS) {
    if (query[name]) qb.andWhere(`${name}.slug = :${name}`, { [name]: query[name] });
  }
  if (query.year) qb.andWhere('examinationYear.year = :year', { year: query.year });
  if (query.language) qb.andWhere('paper.language = :language', { language: query.language });
  if (query.status) qb.andWhere('paper.status = :status', { status: query.status });
  if (query.reviewStatus)
    qb.andWhere('paper.reviewStatus = :reviewStatus', { reviewStatus: query.reviewStatus });

  const tsQuery = query.q ? toTsQuery(query.q) : null;
  if (tsQuery) qb.andWhere(`paper.search_vector @@ to_tsquery('simple', :tsQuery)`, { tsQuery });
  else if (query.q) qb.andWhere('FALSE'); // Text without a single searchable character.

  switch (query.sort ?? (tsQuery ? 'relevance' : 'newest')) {
    case 'relevance':
      if (tsQuery) {
        qb.addSelect(`ts_rank(paper.search_vector, to_tsquery('simple', :tsQuery))`, 'relevance');
        qb.orderBy('relevance', 'DESC');
      }
      break;
    case 'year_desc':
      qb.orderBy('examinationYear.year', 'DESC');
      break;
    case 'year_asc':
      qb.orderBy('examinationYear.year', 'ASC');
      break;
    case 'title':
      qb.orderBy('paper.title', 'ASC');
      break;
    case 'newest':
      break;
  }
  return qb
    .addOrderBy('paper.publishedAt', 'DESC', 'NULLS LAST')
    .addOrderBy('paper.createdAt', 'DESC')
    .addOrderBy('paper.id', 'ASC')
    .offset((query.page - 1) * query.pageSize)
    .limit(query.pageSize);
}
