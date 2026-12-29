import { DefaultNamingStrategy, type NamingStrategyInterface, type Table } from 'typeorm';

const snake = (value: string) => value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

/** snake_case columns and readable, deterministic constraint names. */
export class SnakeNamingStrategy extends DefaultNamingStrategy implements NamingStrategyInterface {
  override columnName(property: string, custom: string | undefined, prefixes: string[]): string {
    return [...prefixes.map(snake), custom ?? snake(property)].join('_');
  }
  override joinColumnName(relation: string, referenced: string): string {
    return `${snake(relation)}_${referenced}`;
  }
  override joinTableColumnName(table: string, property: string, column?: string): string {
    return `${table}_${column ?? snake(property)}`;
  }
  override primaryKeyName(table: Table | string): string {
    return `pk_${this.table(table)}`;
  }
  override foreignKeyName(table: Table | string, columns: string[]): string {
    return `fk_${this.table(table)}_${columns.join('_')}`;
  }
  override uniqueConstraintName(table: Table | string, columns: string[]): string {
    return `uq_${this.table(table)}_${columns.join('_')}`;
  }
  override relationConstraintName(table: Table | string, columns: string[]): string {
    return `uq_${this.table(table)}_${columns.join('_')}`;
  }
  override indexName(table: Table | string, columns: string[]): string {
    return `ix_${this.table(table)}_${columns.join('_')}`;
  }
  private table(table: Table | string): string {
    return (typeof table === 'string' ? table : table.name).split('.').pop()!;
  }
}
