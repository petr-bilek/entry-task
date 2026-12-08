import {ApiError} from '../api/client';

// A key of src/i18n/en.json, or a text from the API (it already reads as a sentence).
export type Message = {key: string} | {text: string};

// message for the form or page, fields for the form fields by name (422, a taken username).
export type ErrorMessages = {message?: Message; fields: Record<string, Message>};

export const SESSION_USER_MISMATCH = 'urn:zentask:problem:session-user-mismatch';

// A 401 and another user's session are AuthProvider's: it logs out, or reloads the user and goes to the list.
export const isSessionError = (error: unknown) =>
  error instanceof ApiError &&
  (error.status === 401 || error.problem?.type === SESSION_USER_MISMATCH);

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
    return {fields: {username: {key: 'error.usernameTaken'}}};
  }
  if (status === 422 && problem?.violations?.length) {
    const fields: Record<string, Message> = {};
    // The first violation of a field is the one shown.
    for (const {propertyPath, title} of problem.violations) fields[propertyPath] ??= {text: title};
    return {fields};
  }
  if (problem?.detail) return {message: {text: problem.detail}, fields: {}};

  return generic();
}

// errorMessages for a form with the given fields: a 422 whose violations all belong elsewhere gives the generic text,
// so that the submit does not look as if it did nothing.
export function formErrorMessages(error: unknown, fieldNames: string[]): ErrorMessages {
  const result = errorMessages(error);
  const fields = Object.fromEntries(
    Object.entries(result.fields).filter(([name]) => fieldNames.includes(name))
  );
  if (result.message || Object.keys(fields).length) return {...result, fields};

  return generic();
}

// The one message of a page load or an action without form fields: an answer that maps to fields only (a 422 with
// violations, a taken username) would otherwise show nothing.
export const errorMessage = (error: unknown): Message =>
  errorMessages(error).message ?? {key: 'error.generic'};

export const messageText = (t: (key: string) => string, message: Message) =>
  'key' in message ? t(message.key) : message.text;
