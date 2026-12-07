import type {Problem} from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: Problem | undefined,
    readonly method: string,
    readonly path: string
  ) {
    super(`${method} ${path}: ${status} ${problem?.detail ?? problem?.title ?? ''}`.trim());
    this.name = 'ApiError';
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  // The id of the loaded user (me) for /api/todos*: the backend answers 409 when the session belongs to someone else.
  userId?: string;
};

// A network failure rejects with fetch's TypeError, an error status with ApiError.
export async function request<T>(path: string, {method = 'GET', body, userId}: Options = {}) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (userId !== undefined) headers['X-User-Id'] = userId;

  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    // A body that is not JSON (a proxy error page) leaves the status alone.
    const problem = await response.json().catch(() => undefined);
    throw new ApiError(response.status, problem, method, path);
  }

  return (response.status === 204 ? undefined : await response.json()) as T;
}
