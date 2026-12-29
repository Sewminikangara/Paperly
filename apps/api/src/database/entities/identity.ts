import { type RoleKey, USER_STATUSES, type UserStatus } from '@paperly/shared';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { IdentifiedEntity, oneOf, TimestampedEntity } from './base.js';
import { Grade } from './taxonomy.js';

@Entity('permissions')
export class Permission {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  key: string;

  @Column({ type: 'varchar', length: 200 })
  description: string;
}

@Entity('roles')
export class Role {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  key: RoleKey;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @ManyToMany(() => Permission)
  @JoinTable({
    name: 'role_permissions',
    joinColumn: { name: 'role_key', referencedColumnName: 'key' },
    inverseJoinColumn: { name: 'permission_key', referencedColumnName: 'key' },
  })
  permissions: Relation<Permission[]>;
}

@Entity('users')
@Unique(['email'])
@Check('ck_users_status', oneOf('status', USER_STATUSES))
@Check('ck_users_email_lowercase', 'email = lower(email)')
export class User extends TimestampedEntity {
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash: string;

  @Index()
  @Column({ type: 'varchar', length: 40 })
  roleKey: RoleKey;

  @ManyToOne(() => Role, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'role_key' })
  role: Relation<Role>;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: UserStatus;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ type: 'smallint', default: 0 })
  failedLoginCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @OneToOne(() => UserProfile, (profile) => profile.user)
  profile: Relation<UserProfile>;
}

@Entity('user_profiles')
export class UserProfile {
  @PrimaryColumn('uuid')
  userId: string;

  @OneToOne(() => User, (user) => user.profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'varchar', length: 80 })
  displayName: string;

  @Column({ type: 'uuid', nullable: true })
  gradeId: string | null;

  @ManyToOne(() => Grade, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'grade_id' })
  grade: Relation<Grade> | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Server-side session. Only a SHA-256 digest of the cookie value is stored. */
@Entity('sessions')
@Unique(['tokenHash'])
export class Session extends IdentifiedEntity {
  @Index()
  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'char', length: 64 })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  lastUsedAt: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  userAgent: string | null;
}

export const TOKEN_PURPOSES = ['verify_email', 'reset_password'] as const;
export type TokenPurpose = (typeof TOKEN_PURPOSES)[number];

/** Single-use token delivered by email. Only a SHA-256 digest is stored. */
@Entity('auth_tokens')
@Unique(['tokenHash'])
@Index(['userId', 'purpose'])
@Check('ck_auth_tokens_purpose', oneOf('purpose', TOKEN_PURPOSES))
export class AuthToken extends IdentifiedEntity {
  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'varchar', length: 20 })
  purpose: TokenPurpose;

  @Column({ type: 'char', length: 64 })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;
}
