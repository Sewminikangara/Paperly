import { describe, expect, it } from 'vitest';
import { toTsQuery } from '../../src/modules/papers/paper-search.js';

describe('toTsQuery', () => {
  it('builds prefix terms', () => expect(toTsQuery('Physics 2019')).toBe("'physics':* & '2019':*"));
  it('strips operators and quotes', () =>
    expect(toTsQuery(`a' | !b & (c):*`)).toBe("'a':* & 'b':* & 'c':*"));
  it('keeps combining marks', () => expect(toTsQuery('ගණිතය')).toBe("'ගණිතය':*"));
  it('returns null without searchable text', () => expect(toTsQuery("'&|!")).toBeNull());
});
