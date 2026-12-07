import {request} from './client';
import type {Todo, TodoInput} from './types';

// userId is the id of the loaded user (me), sent as X-User-Id.
const todoPath = (key: string) => `/api/todos/${encodeURIComponent(key)}`;

export const listTodos = (userId: string) => request<Todo[]>('/api/todos', {userId});

export const getTodo = (userId: string, key: string) => request<Todo>(todoPath(key), {userId});

export const createTodo = (userId: string, input: TodoInput) =>
  request<Todo>('/api/todos', {method: 'POST', body: input, userId});

export const updateTodo = (userId: string, key: string, input: TodoInput) =>
  request<Todo>(todoPath(key), {method: 'PUT', body: input, userId});

export const setTodoDone = (userId: string, key: string, done: boolean) =>
  request<Todo>(`${todoPath(key)}/${done ? 'complete' : 'incomplete'}`, {method: 'POST', userId});

export const deleteTodo = (userId: string, key: string) =>
  request<void>(todoPath(key), {method: 'DELETE', userId});
