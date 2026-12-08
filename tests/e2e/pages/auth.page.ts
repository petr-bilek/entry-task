import {randomUUID} from 'node:crypto';
import type {APIRequestContext, Page} from '@playwright/test';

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
  if (!response.ok()) throw new Error(`The test user could not be registered: ${response.status()}`);

  return {username, password: PASSWORD};
}

// "Username" and "Password" of the login and register form. By role: the visible label is "* Username" (the star is
// aria-hidden), so getByLabel would not match the exact name; "Password" exact: the eye is "Show password".
export const authForm = (page: Page) => ({
  username: page.getByRole('textbox', {name: 'Username', exact: true}),
  password: page.getByRole('textbox', {name: 'Password', exact: true}),
});

export const topBar = (page: Page) => page.getByRole('banner');
