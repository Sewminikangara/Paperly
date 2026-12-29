import type { DataSource } from 'typeorm';

/**
 * Objects that only exist in migrations because TypeORM cannot express them. Statements that touch
 * nothing else are expected; anything beyond them means a migration is missing.
 */
const MIGRATION_ONLY = [
  'uq_papers_identity',
  'uq_paper_files_current',
  'ix_papers_search_vector',
  'search_vector',
  'fk_papers_curriculum_board',
  'fk_papers_examination_board',
  'fk_papers_year_examination',
  'uq_curriculums_id_board_id',
  'uq_examinations_id_board_id',
  'uq_examination_years_id_examination_id',
];

/** SQL that would be needed to make the database match the entities. */
export async function schemaDrift(db: DataSource): Promise<string[]> {
  const { upQueries } = await db.driver.createSchemaBuilder().log();
  return upQueries
    .map(({ query }) => query)
    .filter((query) => !MIGRATION_ONLY.some((name) => query.includes(`"${name}"`)));
}
