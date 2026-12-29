import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  type Relation,
  Unique,
} from 'typeorm';
import { TimestampedEntity } from './base.js';

export abstract class TaxonomyEntity extends TimestampedEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 120 })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}

@Entity('subjects')
@Unique(['slug'])
export class Subject extends TaxonomyEntity {}

@Entity('categories')
@Unique(['slug'])
export class Category extends TaxonomyEntity {}

@Entity('grades')
@Unique(['slug'])
export class Grade extends TaxonomyEntity {
  /** Ordering of grades from youngest to oldest. */
  @Column({ type: 'smallint' })
  level: number;
}

@Entity('educational_boards')
@Unique(['slug'])
export class EducationalBoard extends TaxonomyEntity {
  /** ISO 3166-1 alpha-2. Null for boards that operate internationally. */
  @Column({ type: 'char', length: 2, nullable: true })
  countryCode: string | null;
}

@Entity('curriculums')
@Unique(['slug'])
export class Curriculum extends TaxonomyEntity {
  @Index()
  @Column('uuid')
  boardId: string;

  @ManyToOne(() => EducationalBoard, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'board_id' })
  board: Relation<EducationalBoard>;
}

@Entity('examinations')
@Unique(['slug'])
export class Examination extends TaxonomyEntity {
  @Index()
  @Column('uuid')
  boardId: string;

  @ManyToOne(() => EducationalBoard, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'board_id' })
  board: Relation<EducationalBoard>;

  @OneToMany(() => ExaminationYear, (year) => year.examination)
  years: Relation<ExaminationYear[]>;
}

@Entity('examination_years')
@Unique(['examinationId', 'year', 'session'])
@Check('ck_examination_years_year', 'year BETWEEN 1900 AND 2100')
export class ExaminationYear extends TimestampedEntity {
  @Column('uuid')
  examinationId: string;

  @ManyToOne(() => Examination, (examination) => examination.years, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'examination_id' })
  examination: Relation<Examination>;

  @Column({ type: 'smallint' })
  year: number;

  @Column({ type: 'varchar', length: 40, default: '' })
  session: string;
}
