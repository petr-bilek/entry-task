import {expect, type Page, test} from '@playwright/test';
import {authForm, newUsername, PASSWORD, registerUser, topBar} from '../auth.page';

const registerButton = (page: Page) => page.getByRole('button', {name: 'Register'});

async function openRegister(page: Page) {
  await page.goto('/register');
  await expect(registerButton(page)).toBeVisible();
}

async function register(page: Page, username: string, password: string) {
  const form = authForm(page);
  await form.username.fill(username);
  await form.password.fill(password);
  await registerButton(page).click();
}

test('a visitor registers and is logged in', {tag: ['@REG-01']}, async ({page}) => {
  const username = newUsername();
  await openRegister(page);

  await register(page, username, 'pass-123');

  await expect(page).toHaveURL('/');
  await expect(topBar(page).getByRole('button', {name: username})).toBeVisible();

  await page.reload();

  await expect(page).toHaveURL('/');
  await expect(topBar(page).getByRole('button', {name: username})).toBeVisible();
});

test('a taken username shows "This username is already taken."', {tag: ['@REG-02']}, async ({
  page,
  request,
}) => {
  const {username} = await registerUser(request);
  await openRegister(page);

  await register(page, username, PASSWORD);

  const form = authForm(page);
  await expect(form.username).toHaveAccessibleDescription('This username is already taken.');
  await expect(page.getByText('This username is already taken.')).toBeVisible();
  await expect(form.username).toBeFocused();
  await expect(page).toHaveURL('/register');
});

test('a too short username shows the rule at "Username"', {tag: ['@REG-03']}, async ({page}) => {
  await openRegister(page);

  await register(page, 'ab', PASSWORD);

  await expect(authForm(page).username).toHaveAccessibleDescription(
    'This value is too short. It should have 3 characters or more.'
  );
  await expect(
    page.getByText('This value is too short. It should have 3 characters or more.')
  ).toBeVisible();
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
  await expect(password).toHaveAccessibleDescription(
    'This value is too short. It should have 8 characters or more.'
  );
  await expect(
    page.getByText('This value is too short. It should have 8 characters or more.')
  ).toBeVisible();
  await expect(password).toBeFocused();
});

test('a rule outside the form fields shows the general error', {tag: ['@REG-06']}, async ({
  page,
}) => {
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
});

test('"Log in" leads to the Login page', {tag: ['@REG-07']}, async ({page}) => {
  await openRegister(page);

  await page.getByRole('link', {name: 'Log in'}).click();

  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('heading', {name: 'It’s good to have you back!'})).toBeVisible();
});

test('the password field asks the browser for a new password', {tag: ['@REG-08']}, async ({
  page,
}) => {
  await openRegister(page);

  const form = authForm(page);
  await expect(form.password).toHaveAttribute('autocomplete', 'new-password');
  await expect(form.username).toHaveAttribute('autocomplete', 'username');
});
