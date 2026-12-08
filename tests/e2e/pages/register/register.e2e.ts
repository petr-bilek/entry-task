import {expect, type Page, test} from '@playwright/test';
import {
  authForm,
  MANDATORY,
  newUsername,
  PASSWORD,
  registerUser,
  settled,
  userMenu,
} from '../auth.page';
import {greeting} from '../todo.page';

const registerButton = (page: Page) => page.getByRole('button', {name: 'Register'});

async function openRegister(page: Page) {
  await page.goto('/register');
  await expect(registerButton(page)).toBeVisible();
}

// "Confirm password" exact: "Password" is a part of its name too. Not in auth.page.ts: only this page has it.
const confirmation = (page: Page) =>
  page.getByRole('textbox', {name: 'Confirm password', exact: true});

const USERNAME_RULE =
  '3–50 characters: letters a–z without accents, digits, dots, underscores and hyphens.';
const PASSWORD_RULE = 'At least 8 characters.';
const USERNAME_SHORT = 'This value is too short. It should have 3 characters or more.';
const PASSWORD_SHORT = 'This value is too short. It should have 8 characters or more.';
const MISMATCH = 'The passwords do not match.';

// The confirmation is the same password unless a test says otherwise.
async function register(page: Page, username: string, password: string, repeated = password) {
  const form = authForm(page);
  await form.username.fill(username);
  await form.password.fill(password);
  await confirmation(page).fill(repeated);
  await registerButton(page).click();
}

test('a visitor registers and is logged in', {tag: ['@REG-01']}, async ({page}) => {
  const username = newUsername();
  await openRegister(page);

  await register(page, username, 'pass-123');

  await expect(page).toHaveURL('/');
  await expect(greeting(page, username)).toBeVisible();
  await expect(userMenu(page, username)).toBeVisible();

  await page.reload();

  await expect(page).toHaveURL('/');
  await expect(userMenu(page, username)).toBeVisible();
});

test(
  'a taken username shows "This username is already taken."',
  {tag: ['@REG-02']},
  async ({page, request}) => {
    const {username} = await registerUser(request);
    await openRegister(page);

    await register(page, username, PASSWORD);

    const form = authForm(page);
    await expect(form.username).toHaveAccessibleDescription('This username is already taken.');
    await expect(page.getByText('This username is already taken.')).toBeVisible();
    await expect(form.username).toBeFocused();
    await expect(page).toHaveURL('/register');
  }
);

test('a too short username shows the rule at "Username"', {tag: ['@REG-03']}, async ({page}) => {
  await openRegister(page);

  await register(page, 'ab', PASSWORD);

  await expect(authForm(page).username).toHaveAccessibleDescription(USERNAME_SHORT);
  await expect(page.getByText(USERNAME_SHORT)).toBeVisible();
  await expect(page.getByText(USERNAME_RULE)).toBeHidden();
  await expect(page).toHaveURL('/register');
});

test('a reloaded Register page stays the Register page', {tag: ['@REG-04']}, async ({page}) => {
  await page.goto('/register');

  await page.reload();

  await expect(page).toHaveURL('/register');
  await expect(page.getByRole('heading', {name: 'Create your account!'})).toBeVisible();
});

test('a too short password shows the rule at "Password"', {tag: ['@REG-05']}, async ({page}) => {
  await openRegister(page);

  await register(page, newUsername(), 'short');

  const {password} = authForm(page);
  await expect(password).toHaveAccessibleDescription(PASSWORD_SHORT);
  await expect(page.getByText(PASSWORD_SHORT)).toBeVisible();
  await expect(page.getByText(PASSWORD_RULE)).toBeHidden();
  await expect(password).toBeFocused();
});

test(
  'a rule outside the form fields shows the general error',
  {tag: ['@REG-06']},
  async ({page}) => {
    await page.route('**/api/auth/register', (route) =>
      route.fulfill({
        status: 422,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'about:blank',
          title: 'Validation failed',
          status: 422,
          violations: [{propertyPath: 'unknown', title: 'This rule belongs to no field.'}],
        }),
      })
    );
    await openRegister(page);

    await register(page, newUsername(), PASSWORD);

    const alert = page.getByRole('alert');
    await expect(alert).toHaveText('Something went wrong. Please try again.');
    await expect(alert).toBeFocused();
    await expect(page).toHaveURL('/register');
    await expect(authForm(page).username).toBeVisible();
    const message = await alert.boundingBox();
    const field = await authForm(page).username.boundingBox();
    expect(message!.y + message!.height).toBeLessThanOrEqual(field!.y);
  }
);

test('"Log in" leads to the Login page', {tag: ['@REG-07']}, async ({page}) => {
  await openRegister(page);

  await page.getByRole('link', {name: 'Log in'}).click();

  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('heading', {name: 'It’s good to have you back!'})).toBeVisible();
});

test(
  'the password field asks the browser for a new password',
  {tag: ['@REG-08']},
  async ({page}) => {
    await openRegister(page);

    const form = authForm(page);
    await expect(form.password).toHaveAttribute('autocomplete', 'new-password');
    await expect(confirmation(page)).toHaveAttribute('autocomplete', 'new-password');
    await expect(form.username).toHaveAttribute('autocomplete', 'username');
  }
);

// REG-09 is `elsewhere` (backend/tests/User/RegistrationTest.php).

test('the tab title names the Register page', {tag: ['@REG-10']}, async ({page}) => {
  await page.goto('/register');

  await expect(page).toHaveTitle('Register - Zentask');
});

test(
  'the rules are shown under "Username" and "Password" before the first attempt',
  {
    tag: ['@REG-11'],
  },
  async ({page}) => {
    await openRegister(page);

    const form = authForm(page);
    await expect(form.username).toHaveAccessibleDescription(USERNAME_RULE);
    await expect(page.getByText(USERNAME_RULE)).toBeVisible();
    await expect(form.password).toHaveAccessibleDescription(PASSWORD_RULE);
    await expect(page.getByText(PASSWORD_RULE)).toBeVisible();
    await expect(confirmation(page)).toHaveAccessibleDescription('');
    await expect(confirmation(page)).not.toHaveAttribute('aria-describedby');
    // Under the fields, not above them.
    for (const [field, rule] of [
      [form.username, USERNAME_RULE],
      [form.password, PASSWORD_RULE],
    ] as const) {
      const fieldBox = await field.boundingBox();
      const ruleBox = await page.getByText(rule).boundingBox();
      expect(ruleBox!.y).toBeGreaterThanOrEqual(fieldBox!.y + fieldBox!.height);
    }
    // No other text in the form, so nothing under "Confirm password" (a <form> has no role without a name: by tag).
    await expect(page.locator('form')).toHaveText(
      `* Username${USERNAME_RULE}* Password${PASSWORD_RULE}* Confirm passwordRegister`
    );
  }
);

test(
  'a different password in "Confirm password" shows "The passwords do not match."',
  {
    tag: ['@REG-12'],
  },
  async ({page}) => {
    await openRegister(page);

    await register(page, newUsername(), PASSWORD, `${PASSWORD}-x`);

    await expect(confirmation(page)).toHaveAccessibleDescription(MISMATCH);
    await expect(page.getByText(MISMATCH)).toBeVisible();
    await expect(confirmation(page)).toBeFocused();
    await expect(page).toHaveURL('/register');
  }
);

test(
  'an empty "Confirm password" shows "The field is mandatory" without a request',
  {
    tag: ['@REG-13'],
  },
  async ({page}) => {
    let requests = 0;
    // Aborted: a test of "no request" needs no answer, and the server never gets a made-up one.
    await page.route('**/api/auth/register', (route) => {
      requests += 1;
      return route.abort();
    });
    await openRegister(page);

    await register(page, newUsername(), PASSWORD, '');

    await expect(confirmation(page)).toHaveAccessibleDescription(MANDATORY);
    await expect(page.getByText(MANDATORY)).toBeVisible();
    await expect(confirmation(page)).toBeFocused();
    await expect(page).toHaveURL('/register');
    await settled(page);
    expect(requests).toBe(0);
  }
);

test(
  'both password errors are shown at once and the focus is in "Password"',
  {
    tag: ['@REG-14'],
  },
  async ({page}) => {
    await openRegister(page);

    await register(page, newUsername(), 'short', 'shorx');

    await expect(authForm(page).password).toHaveAccessibleDescription(PASSWORD_SHORT);
    await expect(page.getByText(PASSWORD_SHORT)).toBeVisible();
    await expect(confirmation(page)).toHaveAccessibleDescription(MISMATCH);
    await expect(page.getByText(MISMATCH)).toBeVisible();
    await expect(authForm(page).password).toBeFocused();
  }
);

test(
  'the rule comes back under "Username" once its error is gone',
  {tag: ['@REG-15']},
  async ({page}) => {
    await openRegister(page);
    await register(page, 'ab', PASSWORD);
    await expect(authForm(page).username).toHaveAccessibleDescription(USERNAME_SHORT);
    await expect(page.getByText(USERNAME_RULE)).toBeHidden();

    await authForm(page).username.fill(newUsername());
    await confirmation(page).clear();
    await registerButton(page).click();

    await expect(authForm(page).username).toHaveAccessibleDescription(USERNAME_RULE);
    await expect(page.getByText(USERNAME_RULE)).toBeVisible();
    await expect(page.getByText(USERNAME_SHORT)).toBeHidden();
    const fieldBox = await authForm(page).username.boundingBox();
    const ruleBox = await page.getByText(USERNAME_RULE).boundingBox();
    expect(ruleBox!.y).toBeGreaterThanOrEqual(fieldBox!.y + fieldBox!.height);
  }
);

test(
  'the eye at "Confirm password" shows and hides only that password',
  {tag: ['@REG-16']},
  async ({page}) => {
    await openRegister(page);
    const {password} = authForm(page);
    await password.fill(PASSWORD);
    await confirmation(page).fill(`${PASSWORD}-x`);
    // Both eyes are named "Show password": the one of "Confirm password" is the button next to its input (XPath: the
    // field has no container with a role to scope by).
    const eye = (name: string) =>
      confirmation(page).locator('xpath=..').getByRole('button', {name});

    await eye('Show password').click();

    await expect(confirmation(page)).toHaveAttribute('type', 'text');
    await expect(confirmation(page)).toHaveValue(`${PASSWORD}-x`);
    await expect(eye('Hide password')).toBeVisible();
    await expect(password).toHaveAttribute('type', 'password');

    await eye('Hide password').click();

    await expect(confirmation(page)).toHaveAttribute('type', 'password');
    await expect(eye('Show password')).toBeVisible();
  }
);
