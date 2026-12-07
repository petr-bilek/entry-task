import {ApiError} from '../api/client';
import type {Problem} from '../api/types';
import {errorMessages} from './errorMessages';

// The type the backend sends (SessionUserListener), written out so that a typo in the module fails the test.
const SESSION_USER_MISMATCH = 'urn:zentask:problem:session-user-mismatch';

const apiError = (method: string, path: string, status: number, problem: Partial<Problem> = {}) =>
  new ApiError(status, {type: 'about:blank', title: 'Error', status, ...problem}, method, path);

test.each([
  ['401 on login', apiError('POST', '/api/auth/login', 401), 'error.invalidCredentials'],
  ['429 on login', apiError('POST', '/api/auth/login', 429), 'error.tooManyAttempts'],
  ['409 on register', apiError('POST', '/api/auth/register', 409), 'error.usernameTaken'],
  [
    '409 session-user-mismatch on GET',
    apiError('GET', '/api/todos', 409, {type: SESSION_USER_MISMATCH, detail: 'Other user.'}),
    'error.sessionUserMismatch',
  ],
  [
    '409 session-user-mismatch on a write',
    apiError('POST', '/api/todos', 409, {type: SESSION_USER_MISMATCH, detail: 'Other user.'}),
    'error.sessionUserMismatch',
  ],
  ['500', apiError('GET', '/api/todos', 500, {detail: 'Internal error.'}), 'error.generic'],
  ['a network failure', new TypeError('Failed to fetch'), 'error.generic'],
])('%s gives the text key', (_, error, key) => {
  expect(errorMessages(error)).toEqual({message: {key}, fields: {}});
});

test('422 gives the API title at its field', () => {
  const error = apiError('POST', '/api/auth/register', 422, {
    violations: [
      {propertyPath: 'username', title: 'This value is too short.'},
      {propertyPath: 'username', title: 'This value is not valid.'},
    ],
  });

  expect(errorMessages(error)).toEqual({fields: {username: 'This value is too short.'}});
});

test('another 409 gives the API detail', () => {
  const error = apiError('POST', '/api/todos', 409, {detail: 'No todo keys are left.'});

  expect(errorMessages(error)).toEqual({message: {text: 'No todo keys are left.'}, fields: {}});
});
