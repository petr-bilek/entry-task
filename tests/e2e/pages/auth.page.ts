import {randomUUID} from 'node:crypto';
import type {APIRequestContext, Locator, Page} from '@playwright/test';

export const PASSWORD = 'secret-pass-123';

// Lower-case letters first, so the avatar shows the upper-casing ("AN"); unique per call (max 50 characters).
export const newUsername = () => `anette-${randomUUID().slice(0, 8)}`;

// Registers a user through the API. The request context decides about the session: `page.request` leaves the user
// logged in in the page, the `request` fixture (its own cookies) leaves the visitor logged out.
export async function registerUser(request: APIRequestContext) {
  const username = newUsername();
  const response = await request.post('/api/auth/register', {
    data: {username, password: PASSWORD, passwordConfirmation: PASSWORD},
  });
  if (!response.ok())
    throw new Error(`The test user could not be registered: ${response.status()}`);

  return {username, password: PASSWORD};
}

// "Username" and "Password" of the login and register form. By role: the visible label is "* Username" (the star is
// aria-hidden), so getByLabel would not match the exact name; "Password" exact: the eye is "Show password".
export const authForm = (page: Page) => ({
  username: page.getByRole('textbox', {name: 'Username', exact: true}),
  password: page.getByRole('textbox', {name: 'Password', exact: true}),
});

export const topBar = (page: Page) => page.getByRole('banner');

export const MANDATORY = 'The field is mandatory';
// The message of the app about another user's session in another tab (a 409 at saving, shown above any page).
export const MISMATCH = 'You are signed in as another user in another tab. Nothing was saved.';
export const GENERIC = 'Something went wrong. Please try again.';
export const EXPIRED = 'Your session has expired. Please log in again.';
// The body of an error answer made up by the test (`route.fulfill`).
export const PROBLEM = {contentType: 'application/problem+json', body: '{}'};

export const alert = (page: Page) => page.getByRole('alert');
// The spinner, in the whole page or in a part of it (`main`: the page's own, not the app's start).
export const loading = (within: Page | Locator) => within.getByRole('status', {name: 'Loading…'});

// A request the test holds back until `open()`: the answer of the server is only delayed. Answers made up by the test
// are errors only (500, 401 by `route.fulfill`), never a success.
export function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });

  return {opened, open};
}

export async function logIn(page: Page, username: string, password: string) {
  const form = authForm(page);
  await form.username.fill(username);
  await form.password.fill(password);
  await page.getByRole('button', {name: 'Log in'}).click();
}

// The trigger of the user menu in the top bar (avatar and username).
export const userMenu = (page: Page, username: string) =>
  topBar(page).getByRole('button', {name: username, exact: true});

// The header the app sends with every todo request: the id of the user logged in through `request` (`GET /api/me`).
export async function userHeaders(request: APIRequestContext) {
  const response = await request.get('/api/me');
  if (!response.ok()) throw new Error(`The logged-in user could not be read: ${response.status()}`);
  const me = (await response.json()) as {id: string};

  return {'X-User-Id': me.id};
}

// Two animation frames: what the page does right after a response or a click (a navigation, a render, a request that
// leaves) has happened by then, so that "nothing happens" is checked after the page had its turn and not before.
export const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
