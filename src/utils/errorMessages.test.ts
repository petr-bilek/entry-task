import {ApiError} from '../api/client';
import type {Problem} from '../api/types';
import {
  errorMessage,
  errorMessages,
  formErrorMessages,
  isSessionError,
  messageText,
} from './errorMessages';

// The type the backend sends (SessionUserListener), written out so that a typo in the module fails the test.
const SESSION_USER_MISMATCH = 'urn:zentask:problem:session-user-mismatch';

const apiError = (method: string, path: string, status: number, problem: Partial<Problem> = {}) =>
  new ApiError(status, {type: 'about:blank', title: 'Error', status, ...problem}, method, path);

test.each([
  ['401 on login', apiError('POST', '/api/auth/login', 401), 'error.invalidCredentials'],
  ['429 on login', apiError('POST', '/api/auth/login', 429), 'error.tooManyAttempts'],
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

test('409 on register gives the text key at the username', () => {
  expect(errorMessages(apiError('POST', '/api/auth/register', 409))).toEqual({
    fields: {username: {key: 'error.usernameTaken'}},
  });
});

test('422 gives the API title at its field', () => {
  const error = apiError('POST', '/api/auth/register', 422, {
    violations: [
      {propertyPath: 'username', title: 'This value is too short.'},
      {propertyPath: 'username', title: 'This value is not valid.'},
    ],
  });

  expect(errorMessages(error)).toEqual({fields: {username: {text: 'This value is too short.'}}});
});

test('another 409 gives the API detail', () => {
  const error = apiError('POST', '/api/todos', 409, {detail: 'No todo keys are left.'});

  expect(errorMessages(error)).toEqual({message: {text: 'No todo keys are left.'}, fields: {}});
});

describe('formErrorMessages', () => {
  const credentials = ['username', 'password'];

  test('a 422 at a field of the form gives the text at the field', () => {
    const error = apiError('POST', '/api/auth/register', 422, {
      violations: [
        {propertyPath: 'username', title: 'This value is too short.'},
        {propertyPath: 'email', title: 'This value is not valid.'},
      ],
    });

    expect(formErrorMessages(error, credentials)).toEqual({
      fields: {username: {text: 'This value is too short.'}},
    });
  });

  test('a 422 with no violation at a field of the form gives the generic text', () => {
    const error = apiError('POST', '/api/auth/register', 422, {
      violations: [{propertyPath: 'email', title: 'This value is not valid.'}],
    });

    expect(formErrorMessages(error, credentials)).toEqual({
      message: {key: 'error.generic'},
      fields: {},
    });
  });

  test('a message passes through', () => {
    const error = apiError('POST', '/api/auth/login', 401);

    expect(formErrorMessages(error, credentials)).toEqual({
      message: {key: 'error.invalidCredentials'},
      fields: {},
    });
  });
});

describe('isSessionError', () => {
  test.each([
    ['401', apiError('GET', '/api/todos', 401)],
    [
      '409 session-user-mismatch',
      apiError('GET', '/api/todos', 409, {type: SESSION_USER_MISMATCH}),
    ],
  ])('%s is a session error', (_, error) => {
    expect(isSessionError(error)).toBe(true);
  });

  test.each([
    ['another 409', apiError('POST', '/api/todos', 409, {detail: 'No todo keys are left.'})],
    ['500', apiError('GET', '/api/todos', 500)],
    ['a network failure', new TypeError('Failed to fetch')],
  ])('%s is not', (_, error) => {
    expect(isSessionError(error)).toBe(false);
  });
});

describe('errorMessage', () => {
  test('an answer with a message gives it', () => {
    const error = apiError('POST', '/api/todos/ZEN00001/complete', 404, {
      detail: 'Todo "ZEN00001" was not found.',
    });

    expect(errorMessage(error)).toEqual({text: 'Todo "ZEN00001" was not found.'});
  });

  test.each([
    [
      'a 422 with violations',
      apiError('GET', '/api/todos', 422, {
        violations: [{propertyPath: 'key', title: 'This value is not valid.'}],
      }),
    ],
    ['a 409 on register', apiError('POST', '/api/auth/register', 409)],
  ])('%s, which maps to fields only, gives the generic text', (_, error) => {
    expect(errorMessage(error)).toEqual({key: 'error.generic'});
  });
});

describe('messageText', () => {
  const t = (key: string) => `translated ${key}`;

  test('a key goes through the translation', () => {
    expect(messageText(t, {key: 'error.generic'})).toBe('translated error.generic');
  });

  test('a text from the API is shown as it is', () => {
    expect(messageText(t, {text: 'No todo keys are left.'})).toBe('No todo keys are left.');
  });
});
