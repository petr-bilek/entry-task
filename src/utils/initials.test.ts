import {initials} from './initials';

test.each([
  ['anette', 'AN'],
  ['.ab', '.A'],
  ['9lives', '9L'],
])('initials of %s are %s', (username, expected) => {
  expect(initials(username)).toBe(expected);
});
