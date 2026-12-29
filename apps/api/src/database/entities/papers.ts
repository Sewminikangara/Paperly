import {
  FILE_KINDS,
  type FileKind,
  PUBLICATION_STATUSES,
  type PublicationStatus,
  REVIEW_STATUSES,
  type ReviewStatus,
  SCAN_STATUSES,
  type ScanStatus,
  VISIBILITIES,
  type Visibility,
} from '@paperly/shared';
import {
  Check,
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  type Relation,
  Unique,
  VersionColumn,
} from 'typeorm';
import { IdentifiedEntity, oneOf, TimestampedEntity } from './base.js';
import { User } from './identity.js';
import {
  Category,
  Curriculum,
  EducationalBoard,
  Examination,
  ExaminationYear,
  Grade,
  Subject,
} from './taxonomy.js';

/**
 * `boardId` and `examinationId` are derivable from the examination year. They are stored so the
 * common filters avoid joins, and composite foreign keys in the migration keep them consistent.
 * The `search_vector` column and the partial unique/GIN indexes are also defined in the migration.
 */
@Entity('papers')
@Unique(['slug'])
@Check('ck_papers_status', oneOf('status', PUBLICATION_STATUSES))
@Check('ck_papers_review_status', oneOf('review_status', REVIEW_STATUSES))
@Check('ck_papers_visibility', oneOf('visibility', VISIBILITIES))
@Check(
  'ck_papers_published_requires_approval',
  "status <> 'published' OR (review_status = 'approved' AND published_at IS NOT NULL)",
)
@Index(['status', 'visibility', 'publishedAt'])
export class Paper extends TimestampedEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'varchar', length: 240 })
  slug: string;

  @Column({ type: 'varchar', length: 40, default: '' })
  paperCode: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Index()
  @Column('uuid')
  subjectId: string;
  @ManyToOne(() => Subject, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subject_id' })
  subject: Relation<Subject>;

  @Index()
  @Column('uuid')
  gradeId: string;
  @ManyToOne(() => Grade, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'grade_id' })
  grade: Relation<Grade>;

  @Index()
  @Column('uuid')
  boardId: string;
  @ManyToOne(() => EducationalBoard, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'board_id' })
  board: Relation<EducationalBoard>;

  @Index()
  @Column('uuid')
  curriculumId: string;
  @ManyToOne(() => Curriculum, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curriculum_id' })
  curriculum: Relation<Curriculum>;

  @Index()
  @Column('uuid')
  examinationId: string;
  @ManyToOne(() => Examination, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'examination_id' })
  examination: Relation<Examination>;

  @Index()
  @Column('uuid')
  examinationYearId: string;
  @ManyToOne(() => ExaminationYear, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'examination_year_id' })
  examinationYear: Relation<ExaminationYear>;

  @Index()
  @Column('uuid')
  categoryId: string;
  @ManyToOne(() => Category, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Relation<Category>;

  @Column({ type: 'varchar', length: 12 })
  language: string;

  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status: PublicationStatus;

  @Column({ type: 'varchar', length: 20, default: 'not_submitted' })
  reviewStatus: ReviewStatus;

  @Column({ type: 'varchar', length: 20, default: 'public' })
  visibility: Visibility;

  @Index()
  @Column('uuid')
  uploadedById: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by_id' })
  uploadedBy: Relation<User>;

  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;
  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewed_by_id' })
  reviewedBy: Relation<User> | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  reviewNotes: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @VersionColumn()
  version: number;

  /** Soft deletion keeps download history and audit records meaningful. */
  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;

  @OneToMany(() => PaperFile, (file) => file.paper)
  files: Relation<PaperFile[]>;

  @OneToOne(() => MarkingScheme, (scheme) => scheme.paper)
  markingScheme: Relation<MarkingScheme> | null;
}

/** A stored PDF. Replaced files are soft-deleted, then their object is purged from storage. */
@Entity('paper_files')
@Unique(['storageKey'])
@Check('ck_paper_files_kind', oneOf('kind', FILE_KINDS))
@Check('ck_paper_files_scan_status', oneOf('scan_status', SCAN_STATUSES))
@Check('ck_paper_files_size', 'size > 0')
@Index(['sha256'])
export class PaperFile extends IdentifiedEntity {
  @Index()
  @Column('uuid')
  paperId: string;
  @ManyToOne(() => Paper, (paper) => paper.files, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'paper_id' })
  paper: Relation<Paper>;

  @Column({ type: 'varchar', length: 20 })
  kind: FileKind;

  @Column({ type: 'varchar', length: 100 })
  storageKey: string;

  @Column({ type: 'varchar', length: 200 })
  originalName: string;

  @Column({ type: 'integer' })
  size: number;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @Column({ type: 'varchar', length: 20 })
  scanStatus: ScanStatus;

  @Column('uuid')
  uploadedById: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by_id' })
  uploadedBy: Relation<User>;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  purgedAt: Date | null;
}

/** Links a paper to its marking scheme file and controls when students may see it. */
@Entity('marking_schemes')
export class MarkingScheme extends TimestampedEntity {
  @Column('uuid')
  paperId: string;
  @OneToOne(() => Paper, (paper) => paper.markingScheme, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'paper_id' })
  paper: Relation<Paper>;

  @Column('uuid')
  fileId: string;
  @OneToOne(() => PaperFile, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id' })
  file: Relation<PaperFile>;

  @Column({ type: 'timestamptz', nullable: true })
  releasedAt: Date | null;
}
