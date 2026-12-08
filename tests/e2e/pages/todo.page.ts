import {expect, type Page} from '@playwright/test';
import {userHeaders} from './auth.page';

export type NewTodo = {title: string; description?: string; done?: boolean};

// Creates the todos of the logged-in user through the API, in this order (a fresh user's keys are ZEN00001…).
export async function addTodos(page: Page, todos: NewTodo[]) {
  const headers = await userHeaders(page.request);
  for (const {title, description, done} of todos) {
    const created = await page.request.post('/api/todos', {headers, data: {title, description}});
    expect(created.ok()).toBe(true);
    if (!done) continue;
    const {key} = (await created.json()) as {key: string};
    expect((await page.request.post(`/api/todos/${key}/complete`, {headers})).ok()).toBe(true);
  }
}
