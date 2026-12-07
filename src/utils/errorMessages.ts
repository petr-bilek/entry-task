import {ApiError} from '../api/client';

// A key of src/i18n/en.json, or a text from the API (it already reads as a sentence).
export type Message = {key: string} | {text: string};

// message for the form or page, fields for the form fields by name (422).
export type ErrorMessages = {message?: Message; fields: Record<string, string>};

export const SESSION_USER_MISMATCH = 'urn:zentask:problem:session-user-mismatch';

const generic = (): ErrorMessages => ({message: {key: 'error.generic'}, fields: {}});

// The type decides before the status: on POST /api/todos a 409 is either another user's session or no keys left.
export function errorMessages(error: unknown): ErrorMessages {
  // A network failure (fetch's TypeError) and anything else that is not an API answer.
  if (!(error instanceof ApiError)) return generic();

  const {status, problem, path} = error;
  if (problem?.type === SESSION_USER_MISMATCH) {
    return {message: {key: 'error.sessionUserMismatch'}, fields: {}};
  }
  if (status >= 500) return generic();
  if (status === 401 && path === '/api/auth/login') {
    return {message: {key: 'error.invalidCredentials'}, fields: {}};
  }
  if (status === 429) return {message: {key: 'error.tooManyAttempts'}, fields: {}};
  if (status === 409 && path === '/api/auth/register') {
    return {message: {key: 'error.usernameTaken'}, fields: {}};
  }
  if (status === 422 && problem?.violations?.length) {
    const fields: Record<string, string> = {};
    // The first violation of a field is the one shown.
    for (const {propertyPath, title} of problem.violations) fields[propertyPath] ??= title;
    return {fields};
  }
  if (problem?.detail) return {message: {text: problem.detail}, fields: {}};

  return generic();
}
