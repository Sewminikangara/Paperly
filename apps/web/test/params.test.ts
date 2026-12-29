import { paperQuerySchema } from '@paperly/shared';
import { describe, expect, it } from 'vitest';
import { readParams, safeNext, toQueryString } from '@/lib/params';

describe('safeNext', () => {
  it.each([
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/\t/evil.test',
    'javascript:alert(1)',
    '',
    undefined,
  ])('refuses %j', (value) => expect(safeNext(value)).toBe('/dashboard'));
  it('keeps local paths', () => expect(safeNext('/papers?q=a')).toBe('/papers?q=a'));
});

describe('readParams', () => {
  it('drops blank, unknown and invalid values', async () => {
    const params = {
      q: ' physics ',
      year: 'abc',
      subject: '',
      page: '2',
      hack: '1',
      grade: ['g-1', 'g-2'],
    };
    expect(await readParams(paperQuerySchema, Promise.resolve(params))).toEqual({
      q: 'physics',
      page: 2,
      pageSize: 20,
      grade: 'g-1',
    });
  });
});

it('omits empty values from addresses', () => {
  expect(toQueryString({ q: 'a b', page: undefined, year: '' })).toBe('?q=a+b');
  expect(toQueryString({})).toBe('');
});
