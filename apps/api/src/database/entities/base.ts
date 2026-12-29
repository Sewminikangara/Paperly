import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export abstract class IdentifiedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

export abstract class TimestampedEntity extends IdentifiedEntity {
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** SQL list for CHECK constraints built from a shared constant. */
export const oneOf = (column: string, values: readonly string[]) =>
  `${column} IN (${values.map((value) => `'${value}'`).join(', ')})`;
