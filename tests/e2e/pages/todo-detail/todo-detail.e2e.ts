import {expect, type Page, type Request, type Route, test} from '@playwright/test';
import {
  alert,
  EXPIRED,
  GENERIC,
  gate,
  loading,
  logIn,
  MISMATCH,
  PROBLEM,
  registerUser,
  settled,
  userHeaders,
  userMenu,
} from '../auth.page';
import {
  addTodos,
  addTodosFromFirstKey,
  back,
  expectAbove,
  lines,
  listed,
  type NewTodo,
  title,
  tryAgain,
  watchTexts,
} from '../todo.page';

// A user registered and logged in in the page, with todos, on the detail of the first one (ZEN00001).
async function openDetail(page: Page, todos: NewTodo[]) {
  const user = await registerUser(page.request);
  await addTodosFromFirstKey(page, todos);
  await page.goto('/todos/ZEN00001');
  await expect(title(page, todos[0].title)).toBeVisible();

  return user;
}

const edit = (page: Page) => page.getByRole('link', {name: 'Edit', exact: true});
const complete = (page: Page) => page.getByRole('button', {name: 'Mark as completed', exact: true});
const incomplete = (page: Page) =>
  page.getByRole('button', {name: 'Mark as incomplete', exact: true});
const remove = (page: Page) => page.getByRole('button', {name: 'Delete', exact: true});

// The paragraph with the description: the only text of the page with this text (the heading has the title).
const description = (page: Page, text: string) => page.getByText(text, {exact: true});

// Takes over the loading of one todo ("GET /api/todos/{key}"); completing and deleting it are left alone.
const routeTodo = (page: Page, answer: (route: Route) => Promise<void> | void) =>
  page.route('**/api/todos/ZEN00001', (route) =>
    route.request().method() === 'GET' ? answer(route) : route.fallback()
  );

test(
  'a click on a todo in the list opens its detail with the whole description',
  {tag: ['@DET-01']},
  async ({page}) => {
    const text = 'Two litres\nSemi-skimmed\n\nFrom the shop on the corner';
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [
      {title: 'Call Anna'},
      {title: 'Buy milk', description: text},
    ]);
    await page.goto('/');

    await page.getByRole('link', {name: 'Buy milk', exact: true}).click();

    await expect(page).toHaveURL('/todos/ZEN00002');
    await expect(title(page, 'Buy milk')).toBeVisible();
    await expect(page.getByText('ZEN00002', {exact: true})).toBeVisible();
    // innerText keeps the line breaks of the text, the empty line included (white-space: pre-wrap).
    await expect(page.getByText('Two litres')).toHaveJSProperty('innerText', text);
    await expect(edit(page)).toBeVisible();
    await expect(complete(page)).toBeVisible();
    await expect(remove(page)).toBeVisible();
  }
);

test('a todo without a description says so', {tag: ['@DET-02']}, async ({page}) => {
  await openDetail(page, [{title: 'Water the plants'}]);

  const empty = page.getByText('No description.', {exact: true});
  await expect(title(page, 'Water the plants')).toBeVisible();
  await expect(empty).toBeVisible();
  await expectAbove(title(page, 'Water the plants'), empty);
});

test(
  '"Mark as completed" and "Mark as incomplete" switch the todo and stay on the detail',
  {tag: ['@DET-03']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk'}]);

    await complete(page).click();

    await expect(incomplete(page)).toBeVisible();
    await expect(complete(page)).toHaveCount(0);
    await expect(page).toHaveURL('/todos/ZEN00001');

    await incomplete(page).click();

    await expect(complete(page)).toBeVisible();
    await expect(page).toHaveURL('/todos/ZEN00001');

    await complete(page).click();
    await expect(incomplete(page)).toBeVisible();
    await back(page).click();

    await expect(listed(page, 'Completed', 'Buy milk')).toBeVisible();
    await expect(page.getByRole('heading', {name: 'To-do', exact: true})).toHaveCount(0);
  }
);

test('"Delete" deletes the todo and leads to the list', {tag: ['@DET-04']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await addTodosFromFirstKey(page, [{title: 'Buy milk'}, {title: 'Call Anna'}]);
  // Not even for a moment may "Task not found" be on the page, nor "Buy milk" on the list after the delete (a stale
  // list from the cache): the page notes it when it shows up. The list is watched from the click on "Delete" on.
  await page.addInitScript(() => {
    const seen = {notFound: false, deletedOnList: false, watchList: false};
    (window as unknown as {seen: typeof seen}).seen = seen;
    new MutationObserver(() => {
      if (document.body?.textContent?.includes('Task not found')) seen.notFound = true;
      if (
        seen.watchList &&
        location.pathname === '/' &&
        [...document.querySelectorAll('a')].some((link) => link.textContent === 'Buy milk')
      )
        seen.deletedOnList = true;
    }).observe(document, {childList: true, subtree: true, characterData: true});
  });
  // Every load of the todo, asked or answered: after the delete none may leave the page.
  const asked: string[] = [];
  const loaded: number[] = [];
  const isLoad = (request: Request) =>
    request.method() === 'GET' && request.url().endsWith('/api/todos/ZEN00001');
  page.on('request', (request) => {
    if (isLoad(request)) asked.push(request.url());
  });
  page.on('response', (response) => {
    if (isLoad(response.request())) loaded.push(response.status());
  });
  const seen = () => page.evaluate(() => (window as unknown as {seen: object}).seen);
  await page.goto('/');
  await page.getByRole('link', {name: 'Buy milk', exact: true}).click();
  await expect(title(page, 'Buy milk')).toBeVisible();

  await page.evaluate(() => {
    (window as unknown as {seen: {watchList: boolean}}).seen.watchList = true;
  });
  await remove(page).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();
  await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
  // The deleted detail is not loaded again (that would answer 404) and "Task not found" was never on the page.
  expect(asked).toHaveLength(1);
  expect(loaded).toEqual([200]);
  expect(await seen()).toEqual({notFound: false, deletedOnList: false, watchList: true});

  await page.goBack();

  await expect(page.getByText('Task not found')).toHaveCount(0);
  await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
  // The observer lives in the document: going back keeps the page or starts a new one with a fresh `seen`.
  expect(await seen()).toMatchObject({notFound: false});

  await page.goto('/');

  await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
  expect(asked).toHaveLength(1);
  expect(loaded).toEqual([200]);
});

test('the back button leads to the list', {tag: ['@DET-05']}, async ({page}) => {
  await openDetail(page, [{title: 'Buy milk'}]);

  await back(page).click();

  await expect(page).toHaveURL('/');
  await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
});

test(
  'a missing key shows "Task not found" with the way back',
  {tag: ['@DET-06']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);

    await page.goto('/todos/ZEN09999');

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(back(page)).toBeVisible();
    await expect(tryAgain(page)).toHaveCount(0);

    await back(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Buy milk')).toBeVisible();
  }
);

test(
  'another user\'s key shows "Task not found" like a missing one',
  {tag: ['@DET-07']},
  async ({page}) => {
    // B first: registering logs the page in as the new user, so A (the last) is the user of the page.
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [
      {title: 'Secret plan', description: 'For B only'},
      {title: 'Call Anna', description: 'About the trip'},
    ]);
    const todosOfB = await page.request.get('/api/todos', {
      headers: await userHeaders(page.request),
    });
    const keysOfB = ((await todosOfB.json()) as {key: string; title: string}[]).map(
      (todo) => `${todo.key} ${todo.title}`
    );
    if (!keysOfB.includes('ZEN00002 Call Anna'))
      throw new Error(`The story cannot be verified: B has no todo ZEN00002, only ${keysOfB}`);
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);

    await page.goto('/todos/ZEN00002');

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(back(page)).toBeVisible();
    await expect(page.getByText('Call Anna')).toHaveCount(0);
    await expect(page.getByText('About the trip')).toHaveCount(0);
    await expect(page.getByText('ZEN00002')).toHaveCount(0);
  }
);

test('a long title and description wrap within the screen', {tag: ['@DET-08']}, async ({page}) => {
  const longTitle = 'Prepare the quarterly report for the whole department and send it to everyone '
    .repeat(3)
    .trim();
  const longDescription = `Remember to check this, ${'W'.repeat(3000)}, before it is sent. `
    .repeat(2)
    .trim();
  await openDetail(page, [{title: longTitle, description: longDescription}]);

  const heading = title(page, longTitle);
  const text = description(page, longDescription);
  await expect(text).toBeVisible();

  const titleLines = await lines(heading);
  const textLines = await lines(text);
  expect(
    titleLines.count,
    'the title must wrap, otherwise the story cannot be verified'
  ).toBeGreaterThan(1);
  expect(textLines.count).toBeGreaterThan(1);
  // The text itself (not only its box) stays within the screen.
  const {width} = page.viewportSize()!;
  expect(titleLines.right).toBeLessThanOrEqual(width);
  expect(textLines.right).toBeLessThanOrEqual(width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
});

test('the detail shows "Loading…" until it arrives', {tag: ['@DET-09']}, async ({page}) => {
  await registerUser(page.request);
  await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
  const answer = gate();
  await routeTodo(page, async (route) => {
    await answer.opened;
    await route.continue();
  });

  await page.goto('/todos/ZEN00001');

  // The tab title comes from the detail itself: it is mounted while the answer is held back.
  await expect(page).toHaveTitle('ZEN00001 - Zentask');
  const main = page.getByRole('main');
  await expect(loading(main)).toBeVisible();
  await expect(main.getByRole('heading')).toHaveCount(0);

  answer.open();

  await expect(title(page, 'Buy milk')).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
});

test('a failed load offers "Try again"', {tag: ['@DET-10']}, async ({page}) => {
  await registerUser(page.request);
  await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
  let failing = true;
  await routeTodo(page, async (route) => {
    if (failing) await route.fulfill({status: 500, ...PROBLEM});
    else await route.continue();
  });

  await page.goto('/todos/ZEN00001');

  await expect(alert(page)).toContainText(GENERIC);
  await expect(tryAgain(page)).toBeVisible();
  await expect(page.getByText('Task not found')).toHaveCount(0);

  failing = false;
  await tryAgain(page).click();

  await expect(alert(page)).toHaveCount(0);
  await expect(title(page, 'Buy milk')).toBeVisible();
});

test(
  'a failed action shows a message above the todo and keeps it',
  {tag: ['@DET-11']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk'}]);
    let failing = true;
    await page.route('**/api/todos/*/complete', async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });

    await complete(page).click();

    await expect(alert(page)).toHaveText(GENERIC);
    await expectAbove(alert(page), title(page, 'Buy milk'));
    await expect(complete(page)).toBeVisible();

    failing = false;
    await complete(page).click();

    await expect(alert(page)).toHaveCount(0);
    await expect(incomplete(page)).toBeVisible();
  }
);

test('the actions are blocked while one runs', {tag: ['@DET-12']}, async ({page}) => {
  await openDetail(page, [{title: 'Buy milk'}]);
  const completed = gate();
  const reloaded = gate();
  let reloadAskedYet = false;
  let holdReload = false;
  await page.route('**/api/todos/ZEN00001/complete', async (route) => {
    await completed.opened;
    await route.continue();
  });
  await routeTodo(page, async (route) => {
    if (holdReload) {
      reloadAskedYet = true;
      await reloaded.opened;
    }
    await route.continue();
  });

  await complete(page).click();

  await expect(complete(page)).toBeDisabled();
  await expect(remove(page)).toBeDisabled();

  holdReload = true;
  completed.open();
  await expect
    .poll(() => reloadAskedYet, {message: 'the todo is not reloaded after completing it'})
    .toBe(true);

  await expect(complete(page)).toBeDisabled();
  await expect(remove(page)).toBeDisabled();

  reloaded.open();

  await expect(incomplete(page)).toBeEnabled();
  await expect(remove(page)).toBeEnabled();
});

test(
  'an action on a todo deleted meanwhile shows "Task not found"',
  {tag: ['@DET-13']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk'}]);
    const deleted = await page.request.delete('/api/todos/ZEN00001', {
      headers: await userHeaders(page.request),
    });
    expect(deleted.ok(), 'the todo could not be deleted through the API').toBe(true);

    await complete(page).click();

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(back(page)).toBeVisible();
    await expect(page).toHaveTitle('Task not found - Zentask');
  }
);

test(
  'an expired session leads to the Login page and says so',
  {tag: ['@DET-14']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk'}]);
    // A made-up error answer (401, an expired session), never a success.
    await page.route('**/api/todos/*/complete', (route) =>
      route.fulfill({status: 401, ...PROBLEM})
    );

    await complete(page).click();

    await expect(page).toHaveURL('/login');
    await expect(page.getByText(EXPIRED, {exact: true})).toBeVisible();
  }
);

test('the tab title names the todo', {tag: ['@DET-15']}, async ({page}) => {
  await openDetail(page, [{title: 'Buy milk'}]);

  await expect(page).toHaveTitle('Buy milk - Zentask');

  await page.goto('/todos/ZEN09999');

  await expect(title(page, 'Task not found')).toBeVisible();
  await expect(page).toHaveTitle('Task not found - Zentask');
});

test(
  'a failed reload after an action offers "Try again" above the todo',
  {tag: ['@DET-16']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk'}]);
    let failing = true;
    await routeTodo(page, async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });

    await complete(page).click();

    await expect(alert(page)).toContainText(GENERIC);
    await expect(tryAgain(page)).toBeVisible();
    await expectAbove(alert(page), title(page, 'Buy milk'));

    failing = false;
    await tryAgain(page).click();

    await expect(alert(page)).toHaveCount(0);
    await expect(incomplete(page)).toBeVisible();
  }
);

test('a failed delete keeps the todo and says so', {tag: ['@DET-17']}, async ({page}) => {
  await openDetail(page, [{title: 'Buy milk'}]);
  await page.route('**/api/todos/ZEN00001', (route) =>
    route.request().method() === 'DELETE'
      ? route.fulfill({status: 500, ...PROBLEM})
      : route.fallback()
  );

  await remove(page).click();

  await expect(alert(page)).toHaveText(GENERIC);
  await expectAbove(alert(page), title(page, 'Buy milk'));
  await expect(page).toHaveURL('/todos/ZEN00001');
});

test('the actions work from the keyboard', {tag: ['@DET-18', '@desktop-only']}, async ({page}) => {
  await openDetail(page, [{title: 'Buy milk'}]);

  await back(page).focus();
  await page.keyboard.press('Tab');
  await expect(edit(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(complete(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(remove(page)).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(complete(page)).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(incomplete(page)).toBeVisible();
});

test('a visitor opening a todo is sent to the Login page', {tag: ['@DET-19']}, async ({page}) => {
  await page.goto('/todos/ZEN00001');

  await expect(page).toHaveURL('/login');
});

test(
  'a click on the description of a todo in the list opens its detail too',
  {tag: ['@DET-20']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk', description: 'Two litres'}]);
    await page.goto('/');

    await page.getByText('Two litres', {exact: true}).click();

    await expect(page).toHaveURL('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();
  }
);

test(
  'on a phone "Edit" and "Delete" take the whole width',
  {tag: ['@DET-21', '@mobile-only']},
  async ({page}) => {
    await openDetail(page, [{title: 'Buy milk', description: 'Two litres'}]);

    // The description is a block: it is as wide as the content of the card.
    const content = await description(page, 'Two litres').boundingBox();
    const editBox = await edit(page).boundingBox();
    const toggleBox = await complete(page).boundingBox();
    const deleteBox = await remove(page).boundingBox();

    for (const box of [editBox, deleteBox]) {
      expect(box!.x).toBeCloseTo(content!.x, 0);
      expect(box!.width).toBeCloseTo(content!.width, 0);
    }
    expect(toggleBox!.y).toBeGreaterThanOrEqual(editBox!.y + editBox!.height);
    expect(toggleBox!.y + toggleBox!.height).toBeLessThanOrEqual(deleteBox!.y);
  }
);

test(
  "a todo open in a tab of the previous user leads to the current user's list",
  {tag: ['@DET-22', '@desktop-only']},
  async ({page}) => {
    // B first: registering logs the page in as the new user, so A (the last) is the user of the first tab.
    const userB = await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Call Anna'}]);
    const userA = await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
    await page.goto('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();

    const second = await page.context().newPage();
    await second.goto('/');
    await userMenu(second, userA.username).click();
    await second.getByRole('button', {name: 'Log out'}).click();
    await expect(second).toHaveURL('/login');
    await logIn(second, userB.username, userB.password);
    await expect(second.getByRole('heading', {name: `Hello ${userB.username}!`})).toBeVisible();

    await remove(page).click();

    await expect(page).toHaveURL('/');
    const greeting = page.getByRole('heading', {name: `Hello ${userB.username}!`});
    await expect(greeting).toBeVisible();
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(alert(page)).toContainText(MISMATCH);
    await expectAbove(alert(page), greeting);
    // Now the cookie is B's: B's todos, read through the API, are as they were.
    const todos = await page.request.get('/api/todos', {
      headers: await userHeaders(page.request),
    });
    expect(await todos.json()).toMatchObject([{key: 'ZEN00001', title: 'Call Anna', done: false}]);
  }
);

test('a running delete blocks the actions and is sent once', {tag: ['@DET-23']}, async ({page}) => {
  const {username} = await openDetail(page, [{title: 'Buy milk'}]);
  const answer = gate();
  let deletes = 0;
  await page.route('**/api/todos/ZEN00001', async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    deletes += 1;
    await answer.opened;

    return route.continue();
  });

  await remove(page).dblclick();

  await expect(complete(page)).toBeDisabled();
  await expect(remove(page)).toBeDisabled();

  answer.open();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();
  // The list has arrived (empty now), so the missing todo is not just a list still loading.
  await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
  expect(deletes).toBe(1);
});

test(
  'leaving the detail before the delete finishes keeps the user where they went',
  {tag: ['@DET-24']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}, {title: 'Call Anna'}]);
    // Every delete is held back until the test lets it go (only the answer is delayed): `asked` says it has left.
    let asked = gate();
    let answer = gate();
    await page.route('**/api/todos/*', async (route) => {
      if (route.request().method() !== 'DELETE') return route.fallback();
      asked.open();
      await answer.opened;

      return route.continue();
    });
    await page.goto('/todos/ZEN00001');
    await expect(title(page, 'Buy milk')).toBeVisible();

    await remove(page).click();
    await asked.opened;
    await back(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    answer.open();

    await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    await settled(page);
    await expect(page).toHaveURL('/');

    asked = gate();
    answer = gate();
    await listed(page, 'To-do', 'Call Anna').click();
    await expect(title(page, 'Call Anna')).toBeVisible();
    await remove(page).click();
    await asked.opened;
    await edit(page).click();

    await expect(page).toHaveURL('/todos/ZEN00002/edit');
    await expect(page.getByRole('textbox', {name: 'Task name', exact: true})).toHaveValue(
      'Call Anna'
    );
    const deleted = page.waitForResponse(
      (response) => response.request().method() === 'DELETE' && response.url().endsWith('/ZEN00002')
    );
    answer.open();

    expect((await deleted).status()).toBe(204);
    await settled(page);
    await expect(page).toHaveURL('/todos/ZEN00002/edit');

    await back(page).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();
    await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
    await expect(page.getByRole('link', {name: 'Call Anna', exact: true})).toHaveCount(0);
  }
);

test(
  'a deleted todo is not shown again on the way back to it',
  {tag: ['@DET-25']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
    const answer = gate();
    let holding = false;
    await routeTodo(page, async (route) => {
      if (holding) await answer.opened;
      await route.continue();
    });
    await page.goto('/');
    await listed(page, 'To-do', 'Buy milk').click();
    await expect(title(page, 'Buy milk')).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL('/');
    await listed(page, 'To-do', 'Buy milk').click();
    await expect(title(page, 'Buy milk')).toBeVisible();
    await remove(page).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();

    holding = true;
    await page.goBack();
    await expect(page).toHaveURL('/');
    await page.goBack();

    await expect(page).toHaveURL('/todos/ZEN00001');
    await expect(loading(page.getByRole('main'))).toBeVisible();
    await expect(title(page, 'Buy milk')).toHaveCount(0);
    await expect(remove(page)).toHaveCount(0);
    await expect(page.getByText('Buy milk')).toHaveCount(0);

    answer.open();

    await expect(title(page, 'Task not found')).toBeVisible();
    await expect(title(page, 'Buy milk')).toHaveCount(0);
  }
);

test(
  '"Delete" on an address with a slash at the end leads to the list too',
  {tag: ['@DET-26']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}, {title: 'Call Anna'}]);
    // "Task not found" must not be on the page even for a moment.
    const seen = await watchTexts(page, ['Task not found']);

    await page.goto('/todos/ZEN00001/');
    await expect(title(page, 'Buy milk')).toBeVisible();
    await remove(page).click();

    await expect(page).toHaveURL('/');
    await expect(listed(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(page.getByRole('link', {name: 'Buy milk', exact: true})).toHaveCount(0);
    await settled(page);
    expect(await seen.seen()).toEqual([]);
  }
);

test(
  'a click in the open "More" menu of a todo in the list does not open its detail',
  {tag: ['@DET-27']},
  async ({page}) => {
    await registerUser(page.request);
    await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
    await page.goto('/');
    await page.getByRole('button', {name: 'More', exact: true}).click();
    // The menu has no role or name: its box is the parent of its buttons (XPath `..`).
    const menu = page.getByRole('button', {name: 'Delete', exact: true}).locator('..');
    await expect(menu).toBeVisible();

    // On the left edge at half the height: the padding of the menu beside its buttons.
    const box = await menu.boundingBox();
    if (!box) throw new Error('The menu is not on the page.');
    await menu.click({position: {x: 2, y: box.height / 2}});

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('button', {name: 'Delete', exact: true})).toBeVisible();
    await expect(page.getByRole('button', {name: 'More', exact: true})).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  }
);
