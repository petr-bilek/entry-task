import {
  type APIRequestContext,
  expect,
  type Page,
  type Request,
  type Route,
  test,
} from '@playwright/test';
import {
  alert,
  EXPIRED,
  GENERIC,
  gate,
  loading,
  logIn,
  MANDATORY,
  MISMATCH,
  PROBLEM,
  registerUser,
  userHeaders,
  userMenu,
} from '../auth.page';
import {
  addTodos,
  back,
  expectAbove,
  lines,
  listed,
  type NewTodo,
  title,
  tryAgain,
} from '../todo.page';

const nameField = (page: Page) => page.getByRole('textbox', {name: 'Task name', exact: true});
const descriptionField = (page: Page) =>
  page.getByRole('textbox', {name: 'Description (Optional)', exact: true});
const createButton = (page: Page) => page.getByRole('button', {name: 'Create task', exact: true});
const saveButton = (page: Page) => page.getByRole('button', {name: 'Save changes', exact: true});
const cancelLink = (page: Page) => page.getByRole('link', {name: 'Cancel', exact: true});
const discardLink = (page: Page) => page.getByRole('link', {name: 'Discard changes', exact: true});
const editLink = (page: Page) => page.getByRole('link', {name: 'Edit', exact: true});
const addTask = (page: Page) => page.getByRole('link', {name: 'Add task', exact: true});
const greeting = (page: Page, username: string) =>
  page.getByRole('heading', {name: `Hello ${username}!`});

// The links of the To-do section, in the order of the list. By tag: a <section> without an accessible name has no
// role.
const todoLinks = (page: Page) =>
  page
    .locator('section')
    .filter({has: page.getByRole('heading', {name: 'To-do', exact: true})})
    .getByRole('link');

// The list item of a todo, found by its title link.
const row = (page: Page, name: string) =>
  page.getByRole('listitem').filter({has: page.getByRole('link', {name, exact: true})});

// A user registered and logged in in the page, with todos, on the form for a new todo.
async function openNew(page: Page, todos: NewTodo[] = []) {
  const user = await registerUser(page.request);
  await addTodos(page, todos);
  await page.goto('/todos/new');
  await expect(nameField(page)).toBeVisible();

  return user;
}

// A user registered and logged in in the page, with todos, on the edit of the first one (ZEN00001).
async function openEdit(page: Page, todos: NewTodo[]) {
  const user = await registerUser(page.request);
  await addTodos(page, todos);
  await page.goto('/todos/ZEN00001/edit');
  await expect(nameField(page)).toHaveValue(todos[0].title);

  return user;
}

// Takes over the loading and saving of ZEN00001 ("GET" and "PUT /api/todos/ZEN00001"); deleting it is left alone.
const routeTodo = (
  page: Page,
  method: 'GET' | 'PUT',
  answer: (route: Route) => Promise<void> | void
) =>
  page.route('**/api/todos/ZEN00001', (route) =>
    route.request().method() === method ? answer(route) : route.fallback()
  );

// The request that creates a todo ("POST /api/todos"), as a predicate of `waitForResponse`.
const isCreate = (request: Request) =>
  request.method() === 'POST' && new URL(request.url()).pathname === '/api/todos';

// The create request of the page is done (the answer is in); a request that fails ends the test with that, instead of
// the wait running into the timeout.
const createDone = (page: Page) =>
  Promise.race([
    page.waitForEvent('requestfinished', {predicate: isCreate}),
    page
      .waitForEvent('requestfailed', {predicate: isCreate})
      .then((request) =>
        Promise.reject(new Error(`The create failed: ${request.failure()?.errorText}`))
      ),
  ]);

// The request that loads the todo ZEN00001 ("GET /api/todos/ZEN00001").
const isLoad = (request: Request) =>
  request.method() === 'GET' && new URL(request.url()).pathname === '/api/todos/ZEN00001';

// Two animation frames: what the page does right after a response (a navigation, a render) has happened by then, so
// that "the page stays where it is" is checked after the answer was handled and not before.
const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );

// Notes every text of `texts` that is on the page at any moment (only while its path is `onPath` when given): the
// page notes it when the text shows up, so that a moment between two checks of the test cannot hide it. Watching
// starts with the page, or with `start()` when `manual` (the earlier texts, say a heading, are not the point).
async function watchTexts(page: Page, texts: string[], onPath?: string, manual = false) {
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

type Todos = {key: string; title: string; description?: string}[];

// Two users of one browser: B first, then A, so that A (the last one registered) is the user of the page.
async function twoUsers(page: Page, todosOfB: NewTodo[], todosOfA: NewTodo[]) {
  const userB = await registerUser(page.request);
  await addTodos(page, todosOfB);
  const userA = await registerUser(page.request);
  await addTodos(page, todosOfA);
  const idOfA = (await userHeaders(page.request))['X-User-Id'];

  return {userA, userB, idOfA};
}

// In a second tab of the same browser A logs out and B logs in through the Login page.
async function switchToB(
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
async function comeBackToFront(page: Page) {
  await page.bringToFront();
  expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', {bubbles: true})));
}

// The todos of the user logged in in the page's browser (after the switch: of B).
async function todosOfCurrentUser(page: Page) {
  const response = await page.request.get('/api/todos', {
    headers: await userHeaders(page.request),
  });
  expect(response.ok(), `the todos could not be read through the API: ${response.status()}`).toBe(
    true
  );

  return (await response.json()) as Todos;
}

// The todos of a user, read through a context of its own (it logs in again).
async function todosOfUser(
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

test(
  '"Add task" opens an empty form and "Create task" adds the todo to the list',
  {tag: ['@FORM-01']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    await addTodos(page, [{title: 'Call Anna'}, {title: 'Water the plants'}]);
    await page.goto('/');
    await expect(greeting(page, username)).toBeVisible();

    await addTask(page).click();

    await expect(page).toHaveURL('/todos/new');
    await expect(title(page, 'New task')).toBeVisible();
    await expect(nameField(page)).toHaveValue('');
    await expect(descriptionField(page)).toHaveValue('');

    await nameField(page).fill('Buy milk');
    await descriptionField(page).fill('Two litres\nSemi-skimmed');
    await createButton(page).click();

    await expect(page).toHaveURL('/');
    await expect(todoLinks(page)).toHaveText(['Call Anna', 'Water the plants', 'Buy milk']);
    await expect(row(page, 'Buy milk').getByText('ZEN00003', {exact: true})).toBeVisible();

    await listed(page, 'To-do', 'Buy milk').click();

    await expect(page).toHaveURL('/todos/ZEN00003');
    await expect(title(page, 'Buy milk')).toBeVisible();
    // innerText keeps the line break of the text (white-space: pre-wrap).
    await expect(page.getByText('Two litres')).toHaveJSProperty(
      'innerText',
      'Two litres\nSemi-skimmed'
    );
  }
);

test(
  'an empty name shows "The field is mandatory" without a request',
  {tag: ['@FORM-02']},
  async ({page}) => {
    await openNew(page);
    const todoRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/todos'))
        todoRequests.push(request.url());
    });

    await createButton(page).click();

    await expect(nameField(page)).toHaveAccessibleDescription(MANDATORY);
    await expect(page.getByText(MANDATORY)).toBeVisible();
    await expect(nameField(page)).toBeFocused();
    expect(todoRequests).toEqual([]);

    // The click takes the focus to the button, so that it is the second submit that brings it back to the field.
    await nameField(page).fill('   ');
    await createButton(page).click();

    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveAccessibleDescription(MANDATORY);
    await expect(page.getByText(MANDATORY)).toBeVisible();
    expect(todoRequests).toEqual([]);
  }
);

test('a double click on "Create task" creates one todo', {tag: ['@FORM-03']}, async ({page}) => {
  await openNew(page);
  await nameField(page).fill('Buy milk');
  const answer = gate();
  let creates = 0;
  // The answer is only delayed: the request goes on to the server.
  await page.route('**/api/todos', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    creates += 1;
    await answer.opened;

    return route.continue();
  });

  await createButton(page).dblclick();

  await expect(createButton(page)).toBeDisabled();

  answer.open();

  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Buy milk')).toHaveCount(1);
  expect(creates).toBe(1);
});

test('a too long name shows the rule at "Task name"', {tag: ['@FORM-04']}, async ({page}) => {
  await openNew(page);
  const longName = 'N'.repeat(256);
  await nameField(page).fill(longName);
  await descriptionField(page).fill('Two litres');

  await createButton(page).click();

  const rule = 'This value is too long. It should have 255 characters or less.';
  await expect(nameField(page)).toHaveAccessibleDescription(rule);
  await expect(page.getByText(rule, {exact: true})).toBeVisible();
  await expect(nameField(page)).toBeFocused();
  await expect(page).toHaveURL('/todos/new');
  await expect(nameField(page)).toHaveValue(longName);
  await expect(descriptionField(page)).toHaveValue('Two litres');
});

test('"Cancel" leads to the list without a new todo', {tag: ['@FORM-05']}, async ({page}) => {
  await openNew(page, [{title: 'Call Anna'}]);
  await nameField(page).fill('Buy milk');

  await cancelLink(page).click();

  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);

  const answer = gate();
  await page.route('**/api/todos', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await answer.opened;

    return route.continue();
  });
  await addTask(page).click();
  await nameField(page).fill('Water the plants');
  const created = createDone(page);
  await createButton(page).click();
  await cancelLink(page).click();
  await expect(page).toHaveURL('/');
  await listed(page, 'To-do', 'Call Anna').click();
  await expect(title(page, 'Call Anna')).toBeVisible();

  answer.open();
  await created;
  await settled(page);

  await expect(page).toHaveURL('/todos/ZEN00001');
  await expect(title(page, 'Call Anna')).toBeVisible();

  await back(page).click();

  await expect(listed(page, 'To-do', 'Water the plants')).toBeVisible();
  await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
});

test(
  '"Edit" in "More" opens the todo in the form and "Save changes" saves it',
  {tag: ['@FORM-06']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    await addTodos(page, [{title: 'Call Anna'}, {title: 'Buy milk', description: 'Two litres'}]);
    await page.goto('/');
    await expect(greeting(page, username)).toBeVisible();

    await row(page, 'Buy milk').getByRole('button', {name: 'More', exact: true}).click();
    await row(page, 'Buy milk').getByRole('button', {name: 'Edit', exact: true}).click();

    await expect(page).toHaveURL('/todos/ZEN00002/edit');
    await expect(title(page, 'Buy milk')).toBeVisible();
    await expect(page.getByText('ZEN00002', {exact: true})).toBeVisible();
    await expect(nameField(page)).toHaveValue('Buy milk');
    await expect(descriptionField(page)).toHaveValue('Two litres');

    await nameField(page).fill('Buy oat milk');
    await saveButton(page).click();

    await expect(page).toHaveURL('/');
    await expect(todoLinks(page)).toHaveText(['Call Anna', 'Buy oat milk']);
    await expect(row(page, 'Buy oat milk').getByText('ZEN00002', {exact: true})).toBeVisible();
    await expect(row(page, 'Call Anna').getByText('ZEN00001', {exact: true})).toBeVisible();
    await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
  }
);

test(
  '"Edit" on the detail opens the form with the values of the todo',
  {tag: ['@FORM-07']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodos(page, [{title: 'Buy milk', description: 'Two litres\nSemi-skimmed'}]);
    await page.goto('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();

    await editLink(page).click();

    await expect(page).toHaveURL('/todos/ZEN00001/edit');
    await expect(nameField(page)).toHaveValue('Buy milk');
    await expect(descriptionField(page)).toHaveValue('Two litres\nSemi-skimmed');
  }
);

test(
  '"Discard changes" leads to the list with the todo unchanged',
  {tag: ['@FORM-08']},
  async ({page}) => {
    await openEdit(page, [{title: 'Buy milk'}]);
    await nameField(page).fill('Buy oat milk');

    await discardLink(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
    await expect(page.getByRole('link', {name: 'Buy oat milk', exact: true})).toHaveCount(0);
  }
);

test(
  'a missing key in the edit shows "Task not found" with the way back',
  {tag: ['@FORM-09']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodos(page, [{title: 'Buy milk'}]);

    await page.goto('/todos/ZEN09999/edit');

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(back(page)).toBeVisible();
    await expect(nameField(page)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);
    await expect(page).toHaveTitle('Task not found - Zentask');

    await back(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();

    await page.goto('/todos/a%3Fb/edit');

    await expect(title(page, 'Task not found')).toBeVisible();

    // The question mark belongs to the key: not encoded, it would cut the key to the existing "ZEN00001".
    await page.goto('/todos/ZEN00001%3Fx/edit');

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(nameField(page)).toHaveCount(0);
  }
);

test(
  "saving the edit in a tab of the previous user saves nothing and leads to the current user's list",
  {tag: ['@FORM-10', '@desktop-only']},
  async ({page, request}) => {
    const {userA, userB} = await twoUsers(page, [{title: 'Call Anna'}], [{title: 'Buy milk'}]);
    // A's list is in the cache of the page (the edit is opened from it), so it would show for a moment if the app kept
    // it: the list is watched from the click on "Save changes" on.
    const leaked = await watchTexts(page, ['Buy milk', 'Buy oat milk'], '/', true);
    await page.goto('/');
    await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
    await row(page, 'Buy milk').getByRole('button', {name: 'More', exact: true}).click();
    await row(page, 'Buy milk').getByRole('button', {name: 'Edit', exact: true}).click();
    await expect(nameField(page)).toHaveValue('Buy milk');
    await nameField(page).fill('Buy oat milk');
    await switchToB(page, userA, userB);
    await leaked.start();

    await saveButton(page).click();

    await expect(page).toHaveURL('/');
    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(alert(page)).toContainText(MISMATCH);
    await expectAbove(alert(page), greeting(page, userB.username));
    expect(await leaked.seen()).toEqual([]);
    // Now the cookie is B's: B's todos are as they were, and so are A's.
    expect(await todosOfCurrentUser(page)).toMatchObject([{key: 'ZEN00001', title: 'Call Anna'}]);
    expect(await todosOfUser(request, userA)).toMatchObject([{key: 'ZEN00001', title: 'Buy milk'}]);

    await alert(page).getByRole('button', {name: 'Dismiss'}).click();

    await expect(alert(page)).toHaveCount(0);
    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
  }
);

test(
  'creating a todo in a tab of the previous user saves nothing, even after the tab comes back to front',
  {tag: ['@FORM-11', '@desktop-only']},
  async ({page}) => {
    const {userA, userB, idOfA} = await twoUsers(page, [], []);
    const leaked = await watchTexts(page, ['Buy milk'], '/');
    const meRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/me') meRequests.push(request.url());
    });
    await page.goto('/todos/new');
    await nameField(page).fill('Buy milk');
    const atStart = meRequests.length;

    await switchToB(page, userA, userB);
    await comeBackToFront(page);
    await settled(page);
    // The refetch of `me` on focus is off: nothing asks who is logged in until the create is answered.
    expect(meRequests).toHaveLength(atStart);
    const created = page.waitForResponse((response) => isCreate(response.request()));
    await createButton(page).click();

    const response = await created;
    expect(response.request().headers()['x-user-id']).toBe(idOfA);
    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({
      type: 'urn:zentask:problem:session-user-mismatch',
    });
    await expect(page).toHaveURL('/');
    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(alert(page)).toContainText(MISMATCH);
    expect(meRequests).toHaveLength(atStart + 1);
    expect(await leaked.seen()).toEqual([]);
    expect(await todosOfCurrentUser(page)).toEqual([]);
  }
);

test('the tab title names the form', {tag: ['@FORM-12']}, async ({page}) => {
  await registerUser(page.request);
  await addTodos(page, [{title: 'Buy milk'}]);

  await page.goto('/todos/new');

  await expect(page).toHaveTitle('New task - Zentask');

  await page.goto('/todos/ZEN00001/edit');

  await expect(nameField(page)).toHaveValue('Buy milk');
  await expect(page).toHaveTitle('Edit Buy milk - Zentask');
});

test('the back button leads to the list without saving', {tag: ['@FORM-13']}, async ({page}) => {
  await openEdit(page, [{title: 'Buy milk'}]);
  await nameField(page).fill('Buy oat milk');

  await back(page).click();

  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Buy oat milk', exact: true})).toHaveCount(0);
});

test('the edit shows "Loading…" until the todo arrives', {tag: ['@FORM-14']}, async ({page}) => {
  await registerUser(page.request);
  await addTodos(page, [{title: 'Buy milk'}]);
  const answer = gate();
  await routeTodo(page, 'GET', async (route) => {
    await answer.opened;
    await route.continue();
  });

  await page.goto('/todos/ZEN00001/edit');

  // The tab title comes from the form page itself: it is mounted while the answer is held back.
  await expect(page).toHaveTitle('Edit ZEN00001 - Zentask');
  await expect(loading(page.getByRole('main'))).toBeVisible();
  await expect(nameField(page)).toHaveCount(0);

  answer.open();

  await expect(nameField(page)).toHaveValue('Buy milk');
  await expect(loading(page)).toHaveCount(0);
});

test(
  'a failed load of the edit offers "Try again" and no values from before',
  {tag: ['@FORM-15']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodos(page, [{title: 'Buy milk'}]);
    await page.goto('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();
    const renamed = await page.request.put('/api/todos/ZEN00001', {
      headers: await userHeaders(page.request),
      data: {title: 'Buy oat milk'},
    });
    expect(renamed.ok(), 'the todo could not be renamed through the API').toBe(true);
    let failing = true;
    await routeTodo(page, 'GET', async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });

    await editLink(page).click();

    await expect(alert(page)).toContainText(GENERIC);
    await expect(tryAgain(page)).toBeVisible();
    await expect(nameField(page)).toHaveCount(0);
    await expect(page.getByText('Task not found')).toHaveCount(0);

    failing = false;
    await tryAgain(page).click();

    await expect(alert(page)).toHaveCount(0);
    await expect(nameField(page)).toHaveValue('Buy oat milk');

    failing = true;
    await page.goto('/todos/ZEN00001/edit');

    await expect(alert(page)).toContainText(GENERIC);
    await expect(tryAgain(page)).toBeVisible();
    await expect(nameField(page)).toHaveCount(0);
  }
);

test(
  'a failed save shows a message above the form and keeps the values',
  {tag: ['@FORM-16']},
  async ({page}) => {
    await openEdit(page, [{title: 'Buy milk'}]);
    await nameField(page).fill('Buy oat milk');
    let failing = true;
    await routeTodo(page, 'PUT', async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });

    // The failed save reloads the todo under the message: the values are checked after that answer.
    const reloaded = page.waitForResponse((response) => isLoad(response.request()));
    await saveButton(page).click();

    await expect(alert(page)).toHaveText(GENERIC);
    await expect(alert(page)).toBeFocused();
    await expectAbove(alert(page), nameField(page));
    await (await reloaded).finished();
    await settled(page);
    await expect(nameField(page)).toHaveValue('Buy oat milk');
    await expect(alert(page)).toBeFocused();
    await expect(page).toHaveURL('/todos/ZEN00001/edit');

    failing = false;
    await saveButton(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Buy oat milk')).toBeVisible();
  }
);

test(
  'an expired session at saving leads to the Login page and says so',
  {tag: ['@FORM-17']},
  async ({page}) => {
    await openNew(page);
    await nameField(page).fill('Buy milk');
    // A made-up error answer (401, an expired session), never a success.
    await page.route('**/api/todos', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({status: 401, ...PROBLEM})
        : route.fallback()
    );

    await createButton(page).click();

    await expect(page).toHaveURL('/login');
    await expect(page.getByText(EXPIRED, {exact: true})).toBeVisible();
  }
);

test(
  'saving a todo deleted meanwhile shows "Task not found"',
  {tag: ['@FORM-18']},
  async ({page}) => {
    await openEdit(page, [{title: 'Buy milk'}]);
    const deleted = await page.request.delete('/api/todos/ZEN00001', {
      headers: await userHeaders(page.request),
    });
    expect(deleted.ok(), 'the todo could not be deleted through the API').toBe(true);

    await saveButton(page).click();

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(back(page)).toBeVisible();

    await back(page).click();

    await expect(page).toHaveURL('/');
    // The list has arrived (empty now), so the missing todo is not just a list still loading.
    await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();
    await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
  }
);

test('the form works from the keyboard', {tag: ['@FORM-19', '@desktop-only']}, async ({page}) => {
  await openNew(page);
  let creates = 0;
  page.on('request', (request) => {
    if (isCreate(request)) creates += 1;
  });

  await back(page).focus();
  await page.keyboard.press('Tab');
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(descriptionField(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancelLink(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(createButton(page)).toBeFocused();

  await nameField(page).fill('Buy milk');
  await descriptionField(page).fill('Two litres');
  await descriptionField(page).press('Enter');

  await expect(descriptionField(page)).toHaveValue('Two litres\n');
  await settled(page);
  await expect(page).toHaveURL('/todos/new');
  expect(creates).toBe(0);

  await nameField(page).press('Enter');

  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
});

test(
  'on a phone the buttons take the whole width, "Create task" on top',
  {tag: ['@FORM-20', '@mobile-only']},
  async ({page}) => {
    await openNew(page);

    // The form is a block: it is as wide as the content of the card. By tag: it has no accessible name.
    const content = await page.locator('form').boundingBox();
    const create = await createButton(page).boundingBox();
    const cancel = await cancelLink(page).boundingBox();

    for (const box of [create, cancel]) {
      expect(box!.x).toBeCloseTo(content!.x, 0);
      expect(box!.width).toBeCloseTo(content!.width, 0);
    }
    expect(create!.y + create!.height).toBeLessThanOrEqual(cancel!.y);
  }
);

test(
  'a long title in the heading of the edit wraps within the screen',
  {tag: ['@FORM-21']},
  async ({page}) => {
    const longWord = 'W'.repeat(150);
    const longTitle = `Prepare the quarterly report for the whole department ${longWord} and send it`;
    await registerUser(page.request);
    await addTodos(page, [{title: longTitle}]);

    await page.goto('/todos/ZEN00001/edit');

    const heading = title(page, longTitle);
    await expect(heading).toBeVisible();
    // The word does not fit the screen in one line (measured in the font of the heading), so only breaking inside it
    // keeps the text within the screen.
    const wordWidth = await heading.evaluate((element, word) => {
      const probe = document.createElement('span');
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${getComputedStyle(element).font}`;
      probe.textContent = word;
      document.body.append(probe);
      const {width} = probe.getBoundingClientRect();
      probe.remove();

      return width;
    }, longWord);
    expect(wordWidth, 'the word must be wider than the screen').toBeGreaterThan(
      page.viewportSize()!.width
    );
    const wrapped = await lines(heading);
    expect(
      wrapped.count,
      'the title must wrap, otherwise the story cannot be verified'
    ).toBeGreaterThan(1);
    // The text itself (not only its box) stays within the screen.
    expect(wrapped.right).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true);
  }
);

test(
  'a too long description shows the rule at "Description (Optional)"',
  {tag: ['@FORM-22']},
  async ({page}) => {
    await openNew(page);
    await nameField(page).fill('Buy milk');
    await descriptionField(page).fill('D'.repeat(10001));

    await createButton(page).click();

    const rule = 'This value is too long. It should have 10000 characters or less.';
    await expect(descriptionField(page)).toHaveAccessibleDescription(rule);
    await expect(page.getByText(rule, {exact: true})).toBeVisible();
    await expect(descriptionField(page)).toBeFocused();
    await expect(page).toHaveURL('/todos/new');
  }
);

test(
  'a visitor opening the form is sent to the Login page',
  {tag: ['@FORM-23']},
  async ({page}) => {
    await page.goto('/todos/new');

    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('button', {name: 'Log in'})).toBeVisible();

    await page.goto('/todos/ZEN00001/edit');

    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('button', {name: 'Log in'})).toBeVisible();
  }
);

test(
  "an edit in a tab of the previous user that comes back to the front leads to the current user's list",
  {tag: ['@FORM-24', '@desktop-only']},
  async ({page, request}) => {
    const {userA, userB} = await twoUsers(page, [{title: 'Call Anna'}], [{title: 'Buy milk'}]);
    const saves: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET' && new URL(request.url()).pathname.startsWith('/api/todos'))
        saves.push(`${request.method()} ${request.url()}`);
    });
    await page.goto('/todos/ZEN00001/edit');
    await expect(nameField(page)).toHaveValue('Buy milk');
    await nameField(page).fill('Buy oat milk');
    await switchToB(page, userA, userB);

    await comeBackToFront(page);

    await expect(page).toHaveURL('/');
    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(alert(page)).toContainText(MISMATCH);
    await expectAbove(alert(page), greeting(page, userB.username));
    expect(saves).toEqual([]);
    expect(await todosOfCurrentUser(page)).toMatchObject([{key: 'ZEN00001', title: 'Call Anna'}]);
    expect(await todosOfUser(request, userA)).toMatchObject([{key: 'ZEN00001', title: 'Buy milk'}]);
  }
);

test('going back to a saved edit shows the saved values', {tag: ['@FORM-25']}, async ({page}) => {
  await openEdit(page, [{title: 'Buy milk'}]);
  await nameField(page).fill('Buy oat milk');
  await saveButton(page).click();
  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Buy oat milk')).toBeVisible();

  await page.goBack();

  await expect(page).toHaveURL('/todos/ZEN00001/edit');
  await expect(title(page, 'Buy oat milk')).toBeVisible();
  await expect(nameField(page)).toHaveValue('Buy oat milk');
});

test(
  'an expired session while loading the edit leads to the Login page and says so',
  {tag: ['@FORM-26']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodos(page, [{title: 'Buy milk'}]);
    // "Try again" must not show up even for a moment on the way.
    const seen = await watchTexts(page, ['Try again']);
    // A made-up error answer (401, an expired session), never a success.
    await routeTodo(page, 'GET', (route) => route.fulfill({status: 401, ...PROBLEM}));

    await page.goto('/todos/ZEN00001/edit');

    await expect(page).toHaveURL('/login');
    await expect(page.getByText(EXPIRED, {exact: true})).toBeVisible();
    expect(await seen.seen()).toEqual([]);
  }
);

test(
  'a failed reload after a failed save offers "Try again" above the form and keeps the values',
  {tag: ['@FORM-27']},
  async ({page}) => {
    await openEdit(page, [{title: 'Buy milk'}]);
    await nameField(page).fill('Buy oat milk');
    let failing = true;
    await routeTodo(page, 'PUT', async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });
    await routeTodo(page, 'GET', async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });

    await saveButton(page).click();

    // The message of the failed reload (the one with the button), next to the one of the failed save.
    const reload = alert(page).filter({has: tryAgain(page)});
    await expect(reload).toContainText(GENERIC);
    await expectAbove(reload, nameField(page));
    await expect(nameField(page)).toHaveValue('Buy oat milk');

    failing = false;
    // While the reload runs the message is hidden too: the check follows its answer.
    const reloaded = page.waitForResponse((response) => isLoad(response.request()));
    await tryAgain(page).click();

    expect((await reloaded).status()).toBe(200);
    await settled(page);
    await expect(tryAgain(page)).toHaveCount(0);
    await expect(nameField(page)).toHaveValue('Buy oat milk');
  }
);

test(
  'another conflict at saving shows its text and stays on the form',
  {tag: ['@FORM-28']},
  async ({page}) => {
    const detail = 'No todo keys are left: 100000 does not fit in 5 digits.';
    await openNew(page);
    await nameField(page).fill('Buy milk');
    // A made-up error answer (409 without the type of another user's session), never a success.
    await page.route('**/api/todos', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 409,
            contentType: 'application/problem+json',
            body: JSON.stringify({title: 'Conflict', status: 409, detail}),
          })
        : route.fallback()
    );

    await createButton(page).click();

    await expect(alert(page)).toHaveText(detail);
    await expectAbove(alert(page), nameField(page));
    await expect(page).toHaveURL('/todos/new');
    await expect(nameField(page)).toHaveValue('Buy milk');
    await expect(page.getByText(MISMATCH)).toHaveCount(0);
  }
);

test(
  'the edit opened from the detail shows the current values',
  {tag: ['@FORM-29']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodos(page, [{title: 'Buy milk'}]);
    await page.goto('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();
    const renamed = await page.request.put('/api/todos/ZEN00001', {
      headers: await userHeaders(page.request),
      data: {title: 'Buy oat milk'},
    });
    expect(renamed.ok(), 'the todo could not be renamed through the API').toBe(true);

    await editLink(page).click();

    await expect(nameField(page)).toHaveValue('Buy oat milk');
  }
);
