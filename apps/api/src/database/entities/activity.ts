import { FILE_KINDS, type FileKind } from '@paperly/shared';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
  Unique,
} from 'typeorm';
import { IdentifiedEntity, oneOf } from './base.js';
import { User } from './identity.js';
import { Paper, PaperFile } from './papers.js';

@Entity('bookmarks')
@Unique(['userId', 'paperId'])
export class Bookmark extends IdentifiedEntity {
  @Column('uuid')
  userId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Index()
  @Column('uuid')
  paperId: string;
  @ManyToOne(() => Paper, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'paper_id' })
  paper: Relation<Paper>;
}

/** One row per user and paper; `viewedAt` moves forward on each visit. */
@Entity('paper_views')
@Unique(['userId', 'paperId'])
@Index(['userId', 'viewedAt'])
export class PaperView extends IdentifiedEntity {
  @Column('uuid')
  userId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column('uuid')
  paperId: string;
  @ManyToOne(() => Paper, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'paper_id' })
  paper: Relation<Paper>;

  @Column({ type: 'timestamptz' })
  viewedAt: Date;
}

/** Recorded when a download link is issued to an authorised user. */
@Entity('downloads')
@Index(['userId', 'createdAt'])
@Index(['createdAt'])
@Check('ck_downloads_kind', oneOf('kind', FILE_KINDS))
export class Download extends IdentifiedEntity {
  @Column('uuid')
  userId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Index()
  @Column('uuid')
  paperId: string;
  @ManyToOne(() => Paper, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'paper_id' })
  paper: Relation<Paper>;

  @Column('uuid')
  fileId: string;
  @ManyToOne(() => PaperFile, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id' })
  file: Relation<PaperFile>;

  @Column({ type: 'varchar', length: 20 })
  kind: FileKind;
}
