import {formatDate} from './date';

test('formats a date in British English', () => {
  expect(formatDate(new Date(2026, 11, 7))).toBe('7 December 2026');
});
