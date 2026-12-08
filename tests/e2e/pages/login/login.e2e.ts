import {randomUUID} from 'node:crypto';
import {expect, type Page, test} from '@playwright/test';
import {
  authForm,
  EXPIRED,
  GENERIC,
  gate,
  logIn,
  MANDATORY,
  PROBLEM,
  registerUser,
  settled,
  topBar,
  userMenu,
} from '../auth.page';
import {addTodos, expectAbove} from '../todo.page';

const logInButton = (page: Page) => page.getByRole('button', {name: 'Log in'});

// A visitor (not logged in) on the Login page.
async function openLoginAsVisitor(page: Page) {
  await page.goto('/login');
  await expect(logInButton(page)).toBeVisible();
}

// "The field is mandatory": `count` messages, all of them visible.
async function expectMandatory(page: Page, count: number) {
  const hints = page.getByText(MANDATORY);
  await expect(hints).toHaveCount(count);
  for (const hint of await hints.all()) await expect(hint).toBeVisible();
}

// Counts the login requests that leave the page (they are aborted: a test of "no request" needs no answer).
async function countLoginRequests(page: Page) {
  let count = 0;
  await page.route('**/api/auth/login', (route) => {
    count += 1;
    return route.abort();
  });

  return () => count;
}

test(
  'a user logs in and sees the top bar with their name and avatar',
  {tag: ['@LOG-01']},
  async ({page, request}) => {
    const {username, password} = await registerUser(request);
    await openLoginAsVisitor(page);

    await logIn(page, username, password);

    await expect(page).toHaveURL('/');
    await expect(topBar(page).getByRole('img', {name: 'Zentask'})).toBeVisible();
    await expect(userMenu(page, username)).toBeVisible();
    await expect(topBar(page).getByText('AN', {exact: true})).toBeVisible();
  }
);

test(
  'an empty form shows "The field is mandatory" at both fields without a request',
  {
    tag: ['@LOG-02'],
  },
  async ({page}) => {
    const loginRequests = await countLoginRequests(page);
    await openLoginAsVisitor(page);

    await logInButton(page).click();

    const form = authForm(page);
    await expect(form.username).toHaveAccessibleDescription(MANDATORY);
    await expect(form.password).toHaveAccessibleDescription(MANDATORY);
    await expectMandatory(page, 2);
    await expect(page).toHaveURL('/login');
    await expect(form.username).toBeFocused();
    await settled(page);
    expect(loginRequests()).toBe(0);
  }
);

test('a username of spaces only counts as empty', {tag: ['@LOG-03']}, async ({page}) => {
  const loginRequests = await countLoginRequests(page);
  await openLoginAsVisitor(page);

  await logIn(page, '   ', 'any text');

  const form = authForm(page);
  await expect(form.username).toHaveAccessibleDescription(MANDATORY);
  await expectMandatory(page, 1);
  await expect(form.password).toHaveAttribute('aria-invalid', 'false');
  await settled(page);
  expect(loginRequests()).toBe(0);
});

test(
  'a wrong password shows "Invalid username or password."',
  {tag: ['@LOG-04']},
  async ({page, request}) => {
    const {username} = await registerUser(request);
    await openLoginAsVisitor(page);

    await logIn(page, username, 'wrong-password');

    const alert = page.getByRole('alert');
    await expect(alert).toHaveText('Invalid username or password.');
    await expect(alert).toBeFocused();
    await expect(page).toHaveURL('/login');
    await expect(authForm(page).username).toHaveValue(username);
  }
);

test('the eye shows the password and hides it again', {tag: ['@LOG-05']}, async ({page}) => {
  await openLoginAsVisitor(page);
  const {password} = authForm(page);
  await password.fill('hidden-text');
  await expect(password).toHaveAttribute('type', 'password');

  await page.getByRole('button', {name: 'Show password'}).click();

  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('hidden-text');
  await expect(page.getByRole('button', {name: 'Hide password'})).toBeVisible();

  await page.getByRole('button', {name: 'Hide password'}).click();

  await expect(password).toHaveAttribute('type', 'password');
  await expect(page.getByRole('button', {name: 'Show password'})).toBeVisible();
});

test('a visitor opening the list is sent to the Login page', {tag: ['@LOG-06']}, async ({page}) => {
  await page.goto('/');

  await expect(page).toHaveURL('/login');
  await expect(logInButton(page)).toBeVisible();
});

test(
  'a logged-in user opening the Login page is sent to the list',
  {tag: ['@LOG-07']},
  async ({page}) => {
    const {username} = await registerUser(page.request);

    await page.goto('/login');

    await expect(page).toHaveURL('/');
    await expect(userMenu(page, username)).toBeVisible();
  }
);

test(
  'a logged-in user opening the Register page is sent to the list',
  {
    tag: ['@LOG-08'],
  },
  async ({page}) => {
    const {username} = await registerUser(page.request);

    await page.goto('/register');

    await expect(page).toHaveURL('/');
    await expect(userMenu(page, username)).toBeVisible();
  }
);

test(
  'a logged-in user opening an unknown address lands on the list',
  {
    tag: ['@LOG-09'],
  },
  async ({page}) => {
    const {username} = await registerUser(page.request);

    await page.goto('/there-is-no-such-page');

    await expect(page).toHaveURL('/');
    await expect(userMenu(page, username)).toBeVisible();
  }
);

test('"Register" leads to the Register page', {tag: ['@LOG-10']}, async ({page}) => {
  await openLoginAsVisitor(page);

  await page.getByRole('link', {name: 'Register'}).click();

  await expect(page).toHaveURL('/register');
  await expect(page.getByRole('heading', {name: 'Create your account!'})).toBeVisible();
});

test(
  'a failed start offers "Try again" and then shows the user',
  {tag: ['@LOG-11']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    const secondCheck = gate();
    let checks = 0;
    await page.route('**/api/me', async (route) => {
      checks += 1;
      if (checks === 1) {
        await route.fulfill({status: 500, contentType: 'application/problem+json', body: '{}'});
        return;
      }
      await secondCheck.opened;
      await route.continue();
    });

    await page.goto('/');

    await expect(page.getByRole('alert')).toContainText(GENERIC);
    await expect(page).toHaveURL('/');
    await page.getByRole('button', {name: 'Try again'}).click();

    await expect(page.getByRole('status', {name: 'Loading…'})).toBeVisible();
    secondCheck.open();
    await expect(userMenu(page, username)).toBeVisible();
  }
);

test(
  '"Log in" is disabled while the login is in progress',
  {tag: ['@LOG-12']},
  async ({page, request}) => {
    const {username, password} = await registerUser(request);
    const answer = gate();
    // The held request is answered with an error (401), never with a made-up success.
    await page.route('**/api/auth/login', async (route) => {
      await answer.opened;
      await route.fulfill({status: 401, contentType: 'application/problem+json', body: '{}'});
    });
    await openLoginAsVisitor(page);

    await logIn(page, username, password);

    await expect(logInButton(page)).toBeDisabled();
    answer.open();
    await expect(page.getByRole('alert')).toHaveText('Invalid username or password.');
    await expect(logInButton(page)).toBeEnabled();
  }
);

test('Enter in the password field logs in', {tag: ['@LOG-13']}, async ({page, request}) => {
  const {username, password} = await registerUser(request);
  await openLoginAsVisitor(page);
  const form = authForm(page);
  await form.username.fill(username);
  await form.password.fill(password);

  await form.password.press('Enter');

  await expect(page).toHaveURL('/');
  await expect(userMenu(page, username)).toBeVisible();
});

test(
  '"Log out" in the menu under the avatar logs the user out',
  {tag: ['@LOG-14']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    await page.goto('/');

    await userMenu(page, username).click();

    const logOut = page.getByRole('button', {name: 'Log out'});
    await expect(logOut).toBeVisible();
    await logOut.click();

    await expect(page).toHaveURL('/login');
    await page.goto('/');
    await expect(page).toHaveURL('/login');
  }
);

test(
  'the user menu closes with Escape, a click outside or a second click',
  {
    tag: ['@LOG-15'],
  },
  async ({page}) => {
    const {username} = await registerUser(page.request);
    await page.goto('/');
    const trigger = userMenu(page, username);
    const logOut = page.getByRole('button', {name: 'Log out'});
    await trigger.click();
    await expect(logOut).toBeVisible();
    // The click focused the trigger already: move the focus into the menu so that Escape has to bring it back.
    await logOut.focus();
    await expect(logOut).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(logOut).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(logOut).toBeVisible();
    // An empty spot below the top bar (the list page is empty yet), on both displays.
    await page.mouse.click(5, 400);
    await expect(logOut).toBeHidden();

    await trigger.click();
    await expect(logOut).toBeVisible();
    await trigger.click();
    await expect(logOut).toBeHidden();
  }
);

test('a failed logout keeps the user logged in and says so', {tag: ['@LOG-16']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await page.route('**/api/auth/logout', (route) => route.abort());
  await page.goto('/');

  await userMenu(page, username).click();
  await page.getByRole('button', {name: 'Log out'}).click();

  const alert = page.getByRole('alert');
  await expect(alert.getByText(GENERIC, {exact: true})).toBeVisible();
  await expect(alert.getByRole('button', {name: 'Dismiss'})).toBeVisible();
  await expect(page).toHaveURL('/');
  await expect(userMenu(page, username)).toBeVisible();
  await expect(topBar(page)).toBeVisible();
  const bar = await topBar(page).boundingBox();
  const message = await alert.boundingBox();
  expect(message!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height);
});

test('a new attempt replaces the previous message', {tag: ['@LOG-17']}, async ({page, request}) => {
  const {username} = await registerUser(request);
  await openLoginAsVisitor(page);
  await logIn(page, username, 'wrong-password');
  await expect(page.getByRole('alert')).toHaveText('Invalid username or password.');

  const form = authForm(page);
  await form.password.fill('');
  await logInButton(page).click();

  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(form.password).toHaveAccessibleDescription(MANDATORY);
  await expectMandatory(page, 1);
  await expect(form.password).toBeFocused();
});

test(
  'the app shows "Loading…" until it knows who is logged in',
  {tag: ['@LOG-18']},
  async ({page}) => {
    const answer = gate();
    await page.route('**/api/me', async (route) => {
      await answer.opened;
      await route.continue();
    });

    await page.goto('/login');

    await expect(page.getByRole('status', {name: 'Loading…'})).toBeVisible();
    await expect(authForm(page).username).toHaveCount(0);
    answer.open();
    await expect(authForm(page).username).toBeVisible();
    await expect(page.getByRole('status', {name: 'Loading…'})).toHaveCount(0);
  }
);

test('the user menu works from the keyboard', {tag: ['@LOG-19']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await page.goto('/');
  const trigger = userMenu(page, username);
  await trigger.focus();

  await page.keyboard.press('Enter');

  const logOut = page.getByRole('button', {name: 'Log out'});
  await expect(logOut).toBeVisible();
  await expect(trigger).toBeVisible();
  await expect(trigger).toBeFocused();
  const nameBox = await trigger.boundingBox();
  const itemBox = await logOut.boundingBox();
  expect(itemBox!.y).toBeGreaterThanOrEqual(nameBox!.y + nameBox!.height);

  await page.keyboard.press('Tab');
  await expect(logOut).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/login');
});

test(
  'the top bar shows the username as registered, not as typed at login',
  {
    tag: ['@LOG-20'],
  },
  async ({page, request}) => {
    const {username, password} = await registerUser(request);
    await openLoginAsVisitor(page);

    await logIn(page, username.toUpperCase(), password);

    await expect(page).toHaveURL('/');
    await expect(userMenu(page, username)).toHaveText(`AN${username}`);
  }
);

test('a server error at login shows the general error', {tag: ['@LOG-21']}, async ({page}) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({status: 500, contentType: 'application/problem+json', body: '{}'})
  );
  await openLoginAsVisitor(page);

  await logIn(page, 'anette-nobody', 'any-password');

  const alert = page.getByRole('alert');
  await expect(alert).toHaveText(GENERIC);
  await expect(alert).toBeFocused();
  await expect(page).toHaveURL('/login');
});

test(
  'a visitor opening an unknown address lands on the Login page',
  {
    tag: ['@LOG-22'],
  },
  async ({page}) => {
    await page.goto('/there-is-no-such-page');

    await expect(page).toHaveURL('/login');
    await expect(logInButton(page)).toBeVisible();
  }
);

test(
  'spaces around the username at login are dropped',
  {tag: ['@LOG-24']},
  async ({page, request}) => {
    const {username, password} = await registerUser(request);
    await openLoginAsVisitor(page);

    await logIn(page, `  ${username}  `, password);

    await expect(page).toHaveURL('/');
    await expect(userMenu(page, username)).toBeVisible();
  }
);

test('Tab out of the user menu closes it', {tag: ['@LOG-23']}, async ({page}) => {
  const {username} = await registerUser(page.request);
  await page.goto('/');
  const trigger = userMenu(page, username);
  await trigger.focus();
  await page.keyboard.press('Enter');
  const logOut = page.getByRole('button', {name: 'Log out'});
  await expect(logOut).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(logOut).toBeFocused();

  await page.keyboard.press('Tab');

  await expect(page.getByRole('link', {name: 'Add task'})).toBeFocused();
  await expect(logOut).toBeHidden();
});

test('the tab title names the Login page', {tag: ['@LOG-25']}, async ({page}) => {
  await openLoginAsVisitor(page);

  await expect(page).toHaveTitle('Log in - Zentask');
});

// A user with a todo on the list, whose session "expires": the next action on a todo answers 401 (a made-up error
// answer, never a success) and leads to the Login page with the message.
async function expireOnTheList(page: Page) {
  const user = await registerUser(page.request);
  await addTodos(page, [{title: 'Buy milk'}]);
  await page.route('**/api/todos/*/complete', (route) => route.fulfill({status: 401, ...PROBLEM}));
  await page.goto('/');

  return user;
}

const circle = (page: Page) => page.getByRole('checkbox', {name: 'Buy milk', exact: true});
const expired = (page: Page) => page.getByText(EXPIRED, {exact: true});

test(
  'the "session expired" message does not follow to the Register page',
  {tag: ['@LOG-26']},
  async ({page}) => {
    const {username, password} = await expireOnTheList(page);
    await circle(page).click();
    await expect(page).toHaveURL('/login');
    await expect(expired(page)).toBeVisible();

    await page.getByRole('link', {name: 'Register', exact: true}).click();

    await expect(page).toHaveURL('/register');
    await expect(page.getByRole('heading', {name: 'Create your account!'})).toBeVisible();
    await expect(expired(page)).toHaveCount(0);

    await page.getByRole('link', {name: 'Log in', exact: true}).click();

    await expect(page).toHaveURL('/login');
    await expect(logInButton(page)).toBeVisible();
    await expect(expired(page)).toHaveCount(0);

    await logIn(page, username, password);
    await expect(page).toHaveURL('/');
    await circle(page).click();
    await expect(page).toHaveURL('/login');
    await expect(expired(page)).toBeVisible();

    await page.getByRole('link', {name: 'Register', exact: true}).click();

    await expect(page).toHaveURL('/register');
    await expect(page.getByRole('heading', {name: 'Create your account!'})).toBeVisible();
    await expect(expired(page)).toHaveCount(0);

    await page.goBack();

    await expect(page).toHaveURL('/login');
    await expect(logInButton(page)).toBeVisible();
    await expect(expired(page)).toHaveCount(0);
  }
);

test('"Dismiss" closes a message shown above the page', {tag: ['@LOG-27']}, async ({page}) => {
  const {username, password} = await expireOnTheList(page);
  await circle(page).click();
  await expect(page).toHaveURL('/login');
  await expect(expired(page)).toBeVisible();

  await page.getByRole('button', {name: 'Dismiss', exact: true}).click();

  await expect(expired(page)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(logInButton(page)).toBeVisible();
  await expect(authForm(page).username).toBeVisible();

  await logIn(page, username, password);
  await expect(page).toHaveURL('/');
  await page.route('**/api/auth/logout', (route) => route.abort());
  await userMenu(page, username).click();
  await page.getByRole('button', {name: 'Log out'}).click();
  const message = page.getByRole('alert');
  await expect(message.getByText(GENERIC, {exact: true})).toBeVisible();
  await expectAbove(topBar(page), message);

  await message.getByRole('button', {name: 'Dismiss', exact: true}).click();

  await expect(message).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await expect(topBar(page)).toBeVisible();
  await expect(userMenu(page, username)).toBeVisible();
});

test(
  'a logout that works after a failed one leads to the Login page without a message',
  {tag: ['@LOG-28']},
  async ({page}) => {
    const {username} = await registerUser(page.request);
    await page.route('**/api/auth/logout', (route) => route.abort());
    await page.goto('/');
    await userMenu(page, username).click();
    await page.getByRole('button', {name: 'Log out'}).click();
    const message = page.getByRole('alert');
    await expect(message.getByText(GENERIC, {exact: true})).toBeVisible();
    await expectAbove(topBar(page), message);

    // The network works again: the real logout answers.
    await page.unroute('**/api/auth/logout');
    await userMenu(page, username).click();
    await page.getByRole('button', {name: 'Log out'}).click();

    await expect(page).toHaveURL('/login');
    await expect(logInButton(page)).toBeVisible();
    await expect(message).toHaveCount(0);
    await expect(page.getByText(GENERIC)).toHaveCount(0);
  }
);

test(
  'a long username is cut short in the top bar of a phone',
  {tag: ['@LOG-29', '@mobile-only']},
  async ({page, request}) => {
    // 50 characters without spaces (the longest the backend allows), unique per run.
    const username = `long-${randomUUID()}`.slice(0, 50).padEnd(50, 'x');
    expect(username).toHaveLength(50);
    const {password} = await registerUser(request, username);
    await openLoginAsVisitor(page);

    await logIn(page, username, password);

    await expect(page).toHaveURL('/');
    const trigger = userMenu(page, username);
    await expect(trigger).toBeVisible();
    // The name is the text of the trigger itself, the one that shows the ellipsis (tag-less: the only element with it).
    const name = trigger.getByText(username, {exact: true});
    await expect(name).toHaveCSS('text-overflow', 'ellipsis');
    const cut = await name.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(cut).toBe(true);
    // The whole logo: it keeps its proportions, lies inside the page and ends before the name.
    const logo = topBar(page).getByRole('img', {name: 'Zentask'});
    await expect(logo).toBeVisible();
    const logoBox = (await logo.boundingBox())!;
    const natural = await logo.evaluate(
      (el: HTMLImageElement) => el.naturalWidth / el.naturalHeight
    );
    expect(logoBox.x).toBeGreaterThanOrEqual(0);
    expect(logoBox.width / logoBox.height).toBeCloseTo(natural, 1);
    expect(logoBox.x + logoBox.width).toBeLessThanOrEqual((await trigger.boundingBox())!.x);

    // For screen readers: the button that opens the menu is named with the whole username (by role and exact name).
    await expect(topBar(page).getByRole('button', {name: username, exact: true})).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
);
