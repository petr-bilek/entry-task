import {expect, type Locator, type Page} from '@playwright/test';
import {userHeaders} from './auth.page';

export type NewTodo = {title: string; description?: string; done?: boolean};

// Creates the todos of the logged-in user through the API, in this order (a fresh user's keys are ZEN00001…).
export async function addTodos(page: Page, todos: NewTodo[]) {
  const headers = await userHeaders(page.request);
  for (const {title, description, done} of todos) {
    const created = await page.request.post('/api/todos', {headers, data: {title, description}});
    expect(created.ok(), `the todo "${title}" could not be created through the API`).toBe(true);
    if (!done) continue;
    const {key} = (await created.json()) as {key: string};
    const completed = await page.request.post(`/api/todos/${key}/complete`, {headers});
    expect(completed.ok(), `the todo ${key} could not be completed through the API`).toBe(true);
  }
}

// The heading with the title of the todo (or of the page: "New task", "Task not found").
export const title = (page: Page, name: string) =>
  page.getByRole('heading', {name, exact: true, level: 1});
export const back = (page: Page) => page.getByRole('link', {name: 'Back', exact: true});
export const tryAgain = (page: Page) => page.getByRole('button', {name: 'Try again', exact: true});

// The link to a todo in a section of the list. By tag: a <section> without an accessible name has no role.
export const listed = (page: Page, section: 'To-do' | 'Completed', name: string) =>
  page
    .locator('section')
    .filter({has: page.getByRole('heading', {name: section, exact: true})})
    .getByRole('link', {name, exact: true});

// The bottom of one box is not below the top of another one: `upper` stands above `lower` (a message above a heading
// or a form, the top bar above a message).
export async function expectAbove(upper: Locator, lower: Locator) {
  const high = await upper.boundingBox();
  const low = await lower.boundingBox();
  if (!high || !low) throw new Error('A box to compare is not on the page (not visible).');
  expect(high.y + high.height).toBeLessThanOrEqual(low.y);
}

// The line boxes of a text (its range): the number of lines it is wrapped to and how far right the text reaches.
export const lines = (text: Locator) =>
  text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rects = [...range.getClientRects()];

    return {
      count: new Set(rects.map((rect) => Math.round(rect.top))).size,
      right: Math.max(...rects.map((rect) => rect.right)),
    };
  });
