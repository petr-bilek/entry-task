import {expect, type Locator, type Page, type Route, test} from '@playwright/test';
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
  addTodosFromFirstKey,
  comeBackToFront,
  expectAbove,
  greeting,
  type NewTodo,
  switchToB,
  title,
  todosOfCurrentUser,
  todosOfUser,
  tryAgain,
  twoUsers,
  watchTexts,
} from '../todo.page';

// A user registered and logged in in the page, with todos, on the list.
async function openList(page: Page, todos: NewTodo[]) {
  const {username, password} = await registerUser(page.request);
  await addTodosFromFirstKey(page, todos);
  await page.goto('/');
  await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();

  return {username, password};
}

// A section of the list by its heading. By tag: a <section> without an accessible name has no role.
const section = (page: Page, name: 'To-do' | 'Completed') =>
  page.locator('section').filter({has: page.getByRole('heading', {name, exact: true})});

const heading = (page: Page, name: 'To-do' | 'Completed') =>
  page.getByRole('heading', {name, exact: true});

// The list item of a todo, found by its title link, in the whole page or in a section.
const item = (page: Page, title: string, within: Page | Locator = page) =>
  within.getByRole('listitem').filter({has: page.getByRole('link', {name: title, exact: true})});

const itemIn = (page: Page, name: 'To-do' | 'Completed', title: string) =>
  item(page, title, section(page, name));

const circle = (page: Page, title: string) =>
  item(page, title).getByRole('checkbox', {name: title, exact: true});

const more = (page: Page, title: string) =>
  item(page, title).getByRole('button', {name: 'More', exact: true});

// The "More" menu of a todo: its buttons with a text (the trigger "More" has an icon only).
const menuItems = (page: Page, title: string) =>
  item(page, title).getByRole('button').filter({hasText: /./});

const addTask = (page: Page) => page.getByRole('link', {name: 'Add task'});

// Takes over the loading of the list ("GET /api/todos"); creating a todo ("POST /api/todos") is left alone.
const routeList = (page: Page, answer: (route: Route) => Promise<void> | void) =>
  page.route('**/api/todos', (route) =>
    route.request().method() === 'GET' ? answer(route) : route.fallback()
  );

test(
  "a new user sees the greeting, today's date and the empty list",
  {tag: ['@LIST-01']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    // Noon, so that no time zone moves the date.
    await page.clock.setFixedTime(new Date(2026, 11, 7, 12, 0, 0));

    await page.goto('/');

    await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();
    await expect(page.getByText('7 December 2026', {exact: true})).toBeVisible();
    await expect(addTask(page)).toBeVisible();
    await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();
    await expect(page.getByText('There is no more task to do.', {exact: true})).toBeVisible();
    await expect(heading(page, 'To-do')).toHaveCount(0);
    await expect(heading(page, 'Completed')).toHaveCount(0);
  }
);

test(
  'todos are shown in their sections with key and description',
  {tag: ['@LIST-02']},
  async ({page}) => {
    await openList(page, [
      {title: 'Buy milk', description: 'Two litres'},
      {title: 'Call Anna', description: 'About the trip', done: true},
      {title: 'Water the plants'},
    ]);

    const todo = section(page, 'To-do');
    await expect(todo.getByRole('link')).toHaveText(['Buy milk', 'Water the plants']);
    await expect(
      itemIn(page, 'To-do', 'Buy milk').getByText('ZEN00001', {exact: true})
    ).toBeVisible();
    await expect(
      itemIn(page, 'To-do', 'Buy milk').getByText('Two litres', {exact: true})
    ).toBeVisible();
    await expect(
      itemIn(page, 'To-do', 'Water the plants').getByText('ZEN00003', {exact: true})
    ).toBeVisible();
    await expect(itemIn(page, 'To-do', 'Water the plants')).toHaveText(
      /^Water the plants\s*ZEN00003$/
    );
    await expect(todo.getByRole('checkbox', {checked: true})).toHaveCount(0);

    const completed = section(page, 'Completed');
    await expect(completed.getByRole('link')).toHaveText(['Call Anna']);
    await expect(
      itemIn(page, 'Completed', 'Call Anna').getByText('ZEN00002', {exact: true})
    ).toBeVisible();
    await expect(
      itemIn(page, 'Completed', 'Call Anna').getByText('About the trip', {exact: true})
    ).toBeVisible();
    await expect(circle(page, 'Call Anna')).toBeChecked();
  }
);

test('the circle moves a todo to Completed and back', {tag: ['@LIST-03']}, async ({page}) => {
  await openList(page, [{title: 'Buy milk'}]);

  await circle(page, 'Buy milk').click();

  await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();
  await expect(circle(page, 'Buy milk')).toBeChecked();
  await expect(heading(page, 'To-do')).toHaveCount(0);
  await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();

  await circle(page, 'Buy milk').click();

  await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
  await expect(circle(page, 'Buy milk')).not.toBeChecked();
  await expect(heading(page, 'Completed')).toHaveCount(0);

  await page.reload();

  await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
  await expect(heading(page, 'Completed')).toHaveCount(0);
});

test(
  '"More" offers the actions of the todo and "Complete" and "Mark as incomplete" move it',
  {
    tag: ['@LIST-04'],
  },
  async ({page}) => {
    await openList(page, [{title: 'Buy milk'}]);

    await more(page, 'Buy milk').click();

    await expect(menuItems(page, 'Buy milk')).toHaveText(['Complete', 'Edit', 'Delete']);

    await page.getByRole('button', {name: 'Complete', exact: true}).click();

    await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();

    await more(page, 'Buy milk').click();

    await expect(menuItems(page, 'Buy milk')).toHaveText(['Mark as incomplete', 'Edit', 'Delete']);

    await page.getByRole('button', {name: 'Mark as incomplete', exact: true}).click();

    await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
  }
);

test('"Delete" removes the todo', {tag: ['@LIST-05']}, async ({page}) => {
  await openList(page, [{title: 'Buy milk'}, {title: 'Call Anna'}]);

  await more(page, 'Buy milk').click();
  await page.getByRole('button', {name: 'Delete', exact: true}).click();

  await expect(item(page, 'Buy milk')).toHaveCount(0);
  await expect(item(page, 'Call Anna')).toBeVisible();

  await page.reload();

  await expect(item(page, 'Call Anna')).toBeVisible();
  await expect(item(page, 'Buy milk')).toHaveCount(0);
});

test('a long description shows at most two lines', {tag: ['@LIST-06']}, async ({page}) => {
  const description = 'Remember to pick up everything from the shop before it closes. '
    .repeat(14)
    .trim();
  await openList(page, [{title: 'Buy milk', description}]);

  const text = item(page, 'Buy milk').getByText(description, {exact: true});
  await expect(text).toBeVisible();

  // The line boxes of the text (the clipped ones too) against the box that shows it.
  const {lines, visible, clipped} = await text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = element.getBoundingClientRect();
    const tops = new Set<number>();
    let shown = 0;
    for (const rect of range.getClientRects()) {
      if (!tops.has(Math.round(rect.top))) {
        tops.add(Math.round(rect.top));
        if (rect.bottom <= box.bottom + 1) shown += 1;
      }
    }

    // The rest is cut off, not shown outside the box.
    const clipped =
      getComputedStyle(element).overflowY !== 'visible' &&
      element.scrollHeight > element.clientHeight;

    return {lines: tops.size, visible: shown, clipped};
  });
  expect(
    lines,
    'the description must wrap to at least five lines, otherwise the story cannot be verified'
  ).toBeGreaterThanOrEqual(5);
  expect(visible).toBe(2);
  expect(clipped).toBe(true);
});

test('a failed load offers "Try again"', {tag: ['@LIST-07']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
  let failing = true;
  await routeList(page, async (route) => {
    if (failing) await route.fulfill({status: 500, ...PROBLEM});
    else await route.continue();
  });

  await page.goto('/');

  await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();
  await expect(alert(page)).toContainText(GENERIC);
  await expect(alert(page).getByRole('button', {name: 'Try again'})).toBeVisible();
  await expect(heading(page, 'To-do')).toHaveCount(0);
  await expect(item(page, 'Buy milk')).toHaveCount(0);
  await expect(page.getByText('You are amazing!', {exact: true})).toHaveCount(0);

  failing = false;
  await alert(page).getByRole('button', {name: 'Try again'}).click();

  await expect(alert(page)).toHaveCount(0);
  await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
});

test(
  'a failed action shows a message above the list and keeps the list',
  {
    tag: ['@LIST-08'],
  },
  async ({page}) => {
    await openList(page, [{title: 'Buy milk'}]);
    await page.route('**/api/todos/*/complete', (route) =>
      route.fulfill({status: 500, ...PROBLEM})
    );

    await circle(page, 'Buy milk').click();

    await expect(alert(page)).toHaveText(GENERIC);
    await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
    await expect(circle(page, 'Buy milk')).not.toBeChecked();
    const message = await alert(page).boundingBox();
    const list = await heading(page, 'To-do').boundingBox();
    expect(message!.y + message!.height).toBeLessThanOrEqual(list!.y);
  }
);

test('the list shows "Loading…" until it arrives', {tag: ['@LIST-09']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await addTodosFromFirstKey(page, [{title: 'Buy milk'}]);
  const answer = gate();
  await routeList(page, async (route) => {
    await answer.opened;
    await route.continue();
  });

  await page.goto('/');

  const greeting = page.getByRole('heading', {name: `Hello ${username}!`});
  await expect(greeting).toBeVisible();
  await expect(loading(page)).toBeVisible();
  const spinner = await loading(page).boundingBox();
  const title = await greeting.boundingBox();
  expect(spinner!.y).toBeGreaterThanOrEqual(title!.y + title!.height);
  await expect(heading(page, 'To-do')).toHaveCount(0);
  await expect(item(page, 'Buy milk')).toHaveCount(0);

  answer.open();

  await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
  await expect(loading(page)).toHaveCount(0);
});

test('a todo is blocked while its action runs', {tag: ['@LIST-10']}, async ({page}) => {
  await openList(page, [{title: 'Buy milk'}, {title: 'Call Anna'}]);
  const completed = gate();
  const reloaded = gate();
  const reloadAsked = gate();
  let holdReload = false;
  await page.route('**/api/todos/*/complete', async (route) => {
    await completed.opened;
    await route.continue();
  });
  await routeList(page, async (route) => {
    if (holdReload) {
      reloadAsked.open();
      await reloaded.opened;
    }
    await route.continue();
  });

  await circle(page, 'Buy milk').click();

  await expect(circle(page, 'Buy milk')).toBeDisabled();
  await expect(more(page, 'Buy milk')).toBeDisabled();
  await expect(circle(page, 'Call Anna')).toBeEnabled();
  await expect(more(page, 'Call Anna')).toBeEnabled();

  holdReload = true;
  completed.open();
  await reloadAsked.opened;

  await expect(circle(page, 'Buy milk')).toBeDisabled();
  await expect(more(page, 'Buy milk')).toBeDisabled();
  await expect(circle(page, 'Call Anna')).toBeEnabled();
  await expect(more(page, 'Call Anna')).toBeEnabled();

  reloaded.open();

  await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();
  await expect(circle(page, 'Buy milk')).toBeEnabled();
  await expect(more(page, 'Buy milk')).toBeEnabled();
});

test(
  'an expired session leads to the Login page and says so',
  {tag: ['@LIST-11']},
  async ({page}) => {
    const {username, password} = await openList(page, [{title: 'Buy milk'}]);
    // The session is really gone: the browser has no cookie any more and the server answers the action with 401.
    await page.context().clearCookies();

    await circle(page, 'Buy milk').click();

    await expect(page).toHaveURL('/login');
    await expect(page.getByText(EXPIRED, {exact: true})).toBeVisible();

    await logIn(page, username, password);

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', {name: `Hello ${username}!`})).toBeVisible();
    await expect(page.getByText(EXPIRED)).toHaveCount(0);
  }
);

test(
  "the next user in the same tab never sees the previous user's todos",
  {
    tag: ['@LIST-12'],
  },
  async ({page, request}) => {
    const first = await openList(page, [{title: 'Buy milk'}]);
    await expect(item(page, 'Buy milk').getByText('ZEN00001', {exact: true})).toBeVisible();
    // The second user has its own cookies (the `request` fixture), the page stays logged in as the first.
    const second = await registerUser(request);
    const answer = gate();
    await routeList(page, async (route) => {
      await answer.opened;
      await route.continue();
    });

    await userMenu(page, first.username).click();
    await page.getByRole('button', {name: 'Log out'}).click();
    await expect(page).toHaveURL('/login');
    await logIn(page, second.username, second.password);

    await expect(page).toHaveURL('/');
    await expect(loading(page)).toBeVisible();
    await expect(page.getByText('Buy milk')).toHaveCount(0);
    await expect(page.getByText('ZEN00001')).toHaveCount(0);

    answer.open();

    await expect(page.getByRole('heading', {name: `Hello ${second.username}!`})).toBeVisible();
    await expect(page.getByText('You are amazing!', {exact: true})).toBeVisible();
    await expect(page.getByText('Buy milk')).toHaveCount(0);
  }
);

test('the tab title names the list', {tag: ['@LIST-13']}, async ({page}) => {
  await registerUser(page.request);

  await page.goto('/');

  await expect(page).toHaveTitle('Tasks - Zentask');
});

test('the circle works from the keyboard', {tag: ['@LIST-14']}, async ({page}) => {
  await openList(page, [{title: 'Buy milk'}]);
  await expect(circle(page, 'Buy milk')).toBeVisible();

  // "Add task" is the stop before the circle of the first todo.
  await addTask(page).focus();
  await page.keyboard.press('Tab');
  await expect(circle(page, 'Buy milk')).toBeFocused();
  await page.keyboard.press('Space');

  await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();
  await expect(circle(page, 'Buy milk')).toBeChecked();

  await addTask(page).focus();
  await page.keyboard.press('Tab');
  await expect(circle(page, 'Buy milk')).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
  await expect(circle(page, 'Buy milk')).not.toBeChecked();
});

test('the next action removes the message of a failed one', {tag: ['@LIST-15']}, async ({page}) => {
  await openList(page, [{title: 'Buy milk'}]);
  let failing = true;
  await page.route('**/api/todos/*/complete', async (route) => {
    if (failing) await route.fulfill({status: 500, ...PROBLEM});
    else await route.continue();
  });
  await circle(page, 'Buy milk').click();
  await expect(alert(page)).toHaveText(GENERIC);

  failing = false;
  await circle(page, 'Buy milk').click();

  await expect(alert(page)).toHaveCount(0);
  await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();
});

test(
  'a failed reload after an action offers "Try again" above the list',
  {
    tag: ['@LIST-16'],
  },
  async ({page}) => {
    await openList(page, [{title: 'Buy milk'}]);
    let failing = true;
    await routeList(page, async (route) => {
      if (failing) await route.fulfill({status: 500, ...PROBLEM});
      else await route.continue();
    });
    await circle(page, 'Buy milk').click();

    await expect(alert(page)).toContainText(GENERIC);
    await expect(alert(page).getByRole('button', {name: 'Try again'})).toBeVisible();
    await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
    const message = await alert(page).boundingBox();
    const list = await heading(page, 'To-do').boundingBox();
    expect(message!.y + message!.height).toBeLessThanOrEqual(list!.y);

    failing = false;
    await alert(page).getByRole('button', {name: 'Try again'}).click();

    await expect(alert(page)).toHaveCount(0);
    await expect(itemIn(page, 'Completed', 'Buy milk')).toBeVisible();
  }
);

test(
  'an action on a todo deleted meanwhile says it was not found',
  {tag: ['@LIST-17']},
  async ({page}) => {
    await openList(page, [{title: 'Buy milk'}]);
    const deleted = await page.request.delete('/api/todos/ZEN00001', {
      headers: await userHeaders(page.request),
    });
    expect(deleted.ok(), 'the todo could not be deleted through the API').toBe(true);

    await more(page, 'Buy milk').click();
    await page.getByRole('button', {name: 'Delete', exact: true}).click();

    await expect(alert(page)).toHaveText('Todo "ZEN00001" was not found.');
    await expect(item(page, 'Buy milk')).toHaveCount(0);
    // The list is empty now: the message is above its empty state.
    const message = await alert(page).boundingBox();
    const empty = await page.getByText('You are amazing!', {exact: true}).boundingBox();
    expect(message!.y + message!.height).toBeLessThanOrEqual(empty!.y);
  }
);

test(
  'an expired session while loading the list leads to the Login page and says so',
  {
    tag: ['@LIST-18'],
  },
  async ({page}) => {
    await registerUser(page.request);
    await routeList(page, (route) => route.fulfill({status: 401, ...PROBLEM}));

    await page.goto('/');

    await expect(page).toHaveURL('/login');
    await expect(page.getByText(EXPIRED, {exact: true})).toBeVisible();
  }
);

test(
  'logging out while an action runs shows no message about an expired session',
  {
    tag: ['@LIST-19'],
  },
  async ({page}) => {
    const {username} = await openList(page, [{title: 'Buy milk'}]);
    const completed = gate();
    const loggedOut = gate();
    // The answer to the action is a made-up error (401, an expired session), the logout answer is only delayed.
    await page.route('**/api/todos/*/complete', async (route) => {
      await completed.opened;
      await route.fulfill({status: 401, ...PROBLEM});
    });
    await page.route('**/api/auth/logout', async (route) => {
      await loggedOut.opened;
      await route.continue();
    });

    await circle(page, 'Buy milk').click();
    await userMenu(page, username).click();
    await page.getByRole('button', {name: 'Log out'}).click();
    completed.open();

    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('button', {name: 'Log in'})).toBeVisible();
    await expect(alert(page)).toHaveCount(0);
    await expect(page.getByText(EXPIRED)).toHaveCount(0);

    const logoutAnswer = page.waitForResponse('**/api/auth/logout');
    loggedOut.open();
    await logoutAnswer;
    await settled(page);

    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('button', {name: 'Log in'})).toBeVisible();
    await expect(alert(page)).toHaveCount(0);
  }
);

test(
  "an action in a tab of the previous user changes nothing and leads to the current user's list",
  {tag: ['@LIST-20', '@desktop-only']},
  async ({page, request}) => {
    const {userA, userB} = await twoUsers(page, [{title: 'Call Anna'}], [{title: 'Buy milk'}]);
    await page.goto('/');
    await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
    await switchToB(page, userA, userB);

    await circle(page, 'Buy milk').click();

    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(itemIn(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(alert(page)).toContainText(MISMATCH);
    await expectAbove(alert(page), greeting(page, userB.username));
    await expect(page).toHaveURL('/');
    await expect(item(page, 'Buy milk')).toHaveCount(0);
    // Now the cookie is B's: B's todo is as it was, and so is A's.
    expect(await todosOfCurrentUser(page)).toEqual([
      {key: 'ZEN00001', title: 'Call Anna', description: '', done: false},
    ]);
    expect(await todosOfUser(request, userA)).toEqual([
      {key: 'ZEN00001', title: 'Buy milk', description: '', done: false},
    ]);
  }
);

test(
  'a list reloaded in a tab of the previous user shows only the message about the other tab',
  {tag: ['@LIST-21', '@desktop-only']},
  async ({page}) => {
    const {userA, userB} = await twoUsers(page, [{title: 'Call Anna'}], [{title: 'Buy milk'}]);
    // "Try again" must not show up even for a moment.
    const seen = await watchTexts(page, ['Try again']);
    await page.goto('/');
    await expect(itemIn(page, 'To-do', 'Buy milk')).toBeVisible();
    await switchToB(page, userA, userB);
    const answer = gate();
    await page.route('**/api/me', async (route) => {
      await answer.opened;
      await route.continue();
    });

    await comeBackToFront(page);

    // The reload of the list is answered 409 (the message appears), the user is not known yet.
    await expect(page.getByText(MISMATCH, {exact: true})).toBeVisible();
    await settled(page);
    await expect(tryAgain(page)).toHaveCount(0);

    answer.open();

    await expect(greeting(page, userB.username)).toBeVisible();
    await expect(itemIn(page, 'To-do', 'Call Anna')).toBeVisible();
    await expect(page.getByText(MISMATCH, {exact: true})).toHaveCount(1);
    await expect(tryAgain(page)).toHaveCount(0);
    expect(await seen.seen()).toEqual([]);
  }
);

test(
  'a todo deleted from the list is not shown again on the way forward to its detail',
  {tag: ['@LIST-22']},
  async ({page}) => {
    // Neither text may be on the detail even for a moment before the answer. Installed before the first load (an init
    // script reaches only later loads; the way forward is no load) and started just before going forward.
    const seen = await watchTexts(page, ['Buy milk', 'Delete'], '/todos/ZEN00001', true);
    await openList(page, [{title: 'Buy milk'}]);
    const answer = gate();
    let holding = false;
    await page.route('**/api/todos/ZEN00001', async (route) => {
      if (holding && route.request().method() === 'GET') await answer.opened;
      await route.fallback();
    });
    await page.getByRole('link', {name: 'Buy milk', exact: true}).click();
    await expect(title(page, 'Buy milk')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL('/');

    await more(page, 'Buy milk').click();
    await item(page, 'Buy milk').getByRole('button', {name: 'Delete', exact: true}).click();
    await expect(item(page, 'Buy milk')).toHaveCount(0);
    holding = true;
    await seen.start();
    await page.goForward();

    await expect(page).toHaveURL('/todos/ZEN00001');
    await expect(loading(page.getByRole('main'))).toBeVisible();
    await expect(title(page, 'Buy milk')).toHaveCount(0);
    await expect(page.getByText('Buy milk')).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Delete', exact: true})).toHaveCount(0);
    expect(await seen.seen()).toEqual([]);

    answer.open();

    await expect(title(page, 'Task not found')).toBeVisible();
  }
);
