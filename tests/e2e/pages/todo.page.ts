import {type APIRequestContext, expect, type Locator, type Page} from '@playwright/test';
import {logIn, registerUser, userHeaders, userMenu} from './auth.page';

export type NewTodo = {title: string; description?: string; done?: boolean};

// Creates the todos of the logged-in user through the API, in this order (a fresh user's keys are ZEN00001…), and
// returns their keys.
export async function addTodos(page: Page, todos: NewTodo[]) {
  const headers = await userHeaders(page.request);
  const keys: string[] = [];
  for (const {title, description, done} of todos) {
    const created = await page.request.post('/api/todos', {headers, data: {title, description}});
    expect(created.ok(), `the todo "${title}" could not be created through the API`).toBe(true);
    const {key} = (await created.json()) as {key: string};
    keys.push(key);
    if (!done) continue;
    const completed = await page.request.post(`/api/todos/${key}/complete`, {headers});
    expect(completed.ok(), `the todo ${key} could not be completed through the API`).toBe(true);
  }

  return keys;
}

// The stories name the keys "ZEN00001", "ZEN00002"… in the order of creation: a new user's todos have them, unless
// the key settings of the backend differ, and then the stories cannot be verified.
export async function addTodosFromFirstKey(page: Page, todos: NewTodo[]) {
  const keys = await addTodos(page, todos);
  const expected = keys.map((_, index) => `ZEN${String(index + 1).padStart(5, '0')}`);
  if (keys.join() !== expected.join())
    throw new Error(`The story cannot be verified: the todos have the keys ${keys.join(', ')}`);

  return keys;
}

// The greeting of the list of a user.
export const greeting = (page: Page, username: string) =>
  page.getByRole('heading', {name: `Hello ${username}!`});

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

// Notes every text of `texts` that is on the page at any moment (only while its path is `onPath` when given): the
// page notes it when the text shows up, so that a moment between two checks of the test cannot hide it. Watching
// starts with the page, or with `start()` when `manual` (the earlier texts, say a heading, are not the point).
export async function watchTexts(page: Page, texts: string[], onPath?: string, manual = false) {
  type Watch = {seen: string[]; watching: boolean};
  await page.addInitScript(
    ({texts, onPath, manual}) => {
      const watch: Watch = {seen: [], watching: !manual};
      (window as unknown as {watch: Watch}).watch = watch;
      new MutationObserver(() => {
        if (!watch.watching) return;
        if (onPath !== undefined && location.pathname !== onPath) return;
        const body = document.body?.textContent ?? '';
        for (const text of texts)
          if (body.includes(text) && !watch.seen.includes(text)) watch.seen.push(text);
      }).observe(document, {childList: true, subtree: true, characterData: true});
    },
    {texts, onPath, manual}
  );

  return {
    start: () =>
      page.evaluate(() => {
        (window as unknown as {watch: Watch}).watch.watching = true;
      }),
    seen: () => page.evaluate(() => (window as unknown as {watch: Watch}).watch.seen),
  };
}

export type Todos = {key: string; title: string; description: string; done: boolean}[];

// Two users of one browser: B first, then A, so that A (the last one registered) is the user of the page.
export async function twoUsers(page: Page, todosOfB: NewTodo[], todosOfA: NewTodo[]) {
  const userB = await registerUser(page.request);
  await addTodosFromFirstKey(page, todosOfB);
  const userA = await registerUser(page.request);
  await addTodosFromFirstKey(page, todosOfA);
  const idOfA = (await userHeaders(page.request))['X-User-Id'];

  return {userA, userB, idOfA};
}

// In a second tab of the same browser A logs out and B logs in through the Login page.
export async function switchToB(
  page: Page,
  userA: {username: string},
  userB: {username: string; password: string}
) {
  const second = await page.context().newPage();
  await second.goto('/');
  await userMenu(second, userA.username).click();
  await second.getByRole('button', {name: 'Log out'}).click();
  await expect(second).toHaveURL('/login');
  await logIn(second, userB.username, userB.password);
  await expect(greeting(second, userB.username)).toBeVisible();
  await second.close();
}

// What the first tab does when it comes back to the front: TanStack Query listens to this event on the window.
export async function comeBackToFront(page: Page) {
  await page.bringToFront();
  expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', {bubbles: true})));
}

// The todos of the user logged in in the page's browser (after the switch: of B).
export async function todosOfCurrentUser(page: Page) {
  const response = await page.request.get('/api/todos', {
    headers: await userHeaders(page.request),
  });
  expect(response.ok(), `the todos could not be read through the API: ${response.status()}`).toBe(
    true
  );

  return (await response.json()) as Todos;
}

// The todos of a user, read through a context of its own (it logs in again).
export async function todosOfUser(
  request: APIRequestContext,
  {username, password}: {username: string; password: string}
) {
  const login = await request.post('/api/auth/login', {data: {username, password}});
  expect(login.ok(), `the user ${username} could not log in through the API`).toBe(true);
  const response = await request.get('/api/todos', {headers: await userHeaders(request)});
  expect(response.ok(), `the todos of ${username} could not be read: ${response.status()}`).toBe(
    true
  );

  return (await response.json()) as Todos;
}
