# Login — /login

A visitor logs in with a username and password and lands on the todo list. This page also owns the route guards and
the top bar shared by all pages of a logged-in user (logo, avatar, username, the "Log out" menu).
Access: a visitor sees the form; a logged-in user is sent to the list. The top bar is shown to a logged-in user only.
Data: a user registered by the test through the API; usernames start with lower-case letters so the avatar shows the
upper-casing.
Inputs: the session cookie (read through `GET /api/me` once on start); the URL path.
Backend: login throttling (5 attempts per minute, "Too many attempts, try again in a minute.") has no story (plan
D10): the mapping of a 429 to its text key is covered by `src/utils/errorMessages.test.ts` › "429 on login gives
the text key" and the limit by the API tests in `backend/tests`. Credentials rules and every error status of
`POST /api/auth/login` are covered there too. A password of spaces only is a valid password (the backend does not
trim passwords), so it has no story.

## LOG-01 · A user logs in and sees the top bar with their name and avatar

- Who: user · Display: both · Status: test
- Given a registered user "anette…" who is not logged in, on the Login page
- When they fill in "Username" and "Password" and click "Log in"
- Then the list page "/" opens
- And the top bar shows the "Zentask" logo, the username and an avatar with its first two characters in upper case
  ("AN")

## LOG-02 · An empty form shows "The field is mandatory" at both fields without a request

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Login page
- When they click "Log in" with both fields empty
- Then "The field is mandatory" is shown at "Username" and at "Password"
- And no login request is sent and the page stays on "/login"
- And the focus is in "Username", the first field with an error

## LOG-03 · A username of spaces only counts as empty

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Login page
- When they fill in "Username" with spaces only and "Password" with any text and click "Log in"
- Then "The field is mandatory" is shown at "Username" only
- And no login request is sent

## LOG-04 · A wrong password shows "Invalid username or password."

- Who: visitor · Display: both · Status: test
- Given a registered user who is not logged in, on the Login page
- When they fill in their username and a wrong password and click "Log in"
- Then "Invalid username or password." is shown and the focus is on that message
- And the page stays on "/login" with the username still filled in

## LOG-05 · The eye shows the password and hides it again

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Login page and has typed a password
- When they click "Show password"
- Then the password is readable and the button reads "Hide password"
- When they click "Hide password"
- Then the password is hidden again

## LOG-06 · A visitor opening the list is sent to the Login page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/"
- Then the Login page "/login" opens

## LOG-07 · A logged-in user opening the Login page is sent to the list

- Who: user · Display: both · Status: test
- Given the user is logged in
- When they open "/login"
- Then the list page "/" opens with the top bar

## LOG-08 · A logged-in user opening the Register page is sent to the list

- Who: user · Display: both · Status: test
- Given the user is logged in
- When they open "/register"
- Then the list page "/" opens with the top bar

## LOG-09 · A logged-in user opening an unknown address lands on the list

- Who: user · Display: both · Status: test
- Given the user is logged in
- When they open an address the app does not know
- Then the list page "/" opens with the top bar

## LOG-10 · "Register" leads to the Register page

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Login page
- When they click "Register" in "Don’t have an account? Register"
- Then the Register page "/register" opens

## LOG-11 · A failed start offers "Try again" and then shows the user

- Who: user · Display: both · Status: test
- Given the user is logged in and the first check of the session on start fails with a server error
- When they open "/"
- Then the page stays on "/" with "Something went wrong. Please try again." and a "Try again" button
- When they click "Try again" and the second check is delayed
- Then a loading indicator is shown until the answer arrives
- And after the check succeeds the top bar shows their username

## LOG-12 · "Log in" is disabled while the login is in progress

- Who: user · Display: both · Status: test
- Given a registered user who is not logged in, on the Login page, and the login answer is delayed
- When they fill in their credentials and click "Log in"
- Then "Log in" is disabled until the answer arrives

## LOG-13 · Enter in the password field logs in

- Who: user · Display: both · Status: test
- Given a registered user who is not logged in, on the Login page
- When they fill in their credentials and press Enter in "Password"
- Then the list page "/" opens with the top bar

## LOG-14 · "Log out" in the menu under the avatar logs the user out

- Who: user · Display: both · Status: test
- Given the user is logged in and on the list page
- When they click their username in the top bar
- Then a menu with "Log out" opens
- When they click "Log out"
- Then the Login page "/login" opens
- And opening "/" again leads to "/login"

## LOG-15 · The user menu closes with Escape, a click outside or a second click

- Who: user · Display: both · Status: test
- Given the user is logged in and has opened the menu under their username
- When they press Escape
- Then the menu closes and the focus is back on their username
- When they open the menu again and click outside it
- Then the menu closes
- When they open the menu again and click their username once more
- Then the menu closes

## LOG-16 · A failed logout keeps the user logged in and says so

- Who: user · Display: both · Status: test
- Given the user is logged in on the list page and the logout request fails on the network
- When they click "Log out" in the menu under their username
- Then they stay on "/" with the top bar
- And "Something went wrong. Please try again." is shown under the top bar

## LOG-17 · A new attempt replaces the previous message

- Who: visitor · Display: both · Status: test
- Given "Invalid username or password." is shown on the Login page
- When the visitor clears "Password" and clicks "Log in"
- Then "Invalid username or password." disappears
- And "The field is mandatory" is shown at "Password" only and the focus is in "Password"

## LOG-18 · The app shows "Loading…" until it knows who is logged in

- Who: visitor · Display: both · Status: test
- Given the first check of the session on start is delayed
- When the visitor opens "/login"
- Then a loading indicator is shown (named "Loading…" for screen readers) and no form
- And after the answer the Login form appears

## LOG-19 · The user menu works from the keyboard

- Who: user · Display: both · Status: test
- Given the user is logged in and the focus is on their username in the top bar
- When they press Enter
- Then "Log out" is shown under it and the focus stays on their username
- When they press Tab and then Enter
- Then the focus moves to "Log out" and the Login page "/login" opens

## LOG-20 · The top bar shows the username as registered, not as typed at login

- Who: user · Display: both · Status: test
- Given a registered user "anette…"
- When they log in with the username typed in upper case
- Then the top bar shows "anette…" as registered and the avatar "AN"

## LOG-21 · A server error at login shows the general error

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Login page and the login request fails with a server error
- When they fill in a username and a password and click "Log in"
- Then "Something went wrong. Please try again." is shown and the focus is on that message
- And the page stays on "/login"

## LOG-22 · A visitor opening an unknown address lands on the Login page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open an address the app does not know
- Then the Login page "/login" opens

## LOG-23 · Tab out of the user menu closes it

- Who: user · Display: both · Status: test
- Given the user is logged in on the list page and has opened the menu under their username
- When they press Tab from "Log out"
- Then the focus moves to "Add task" and the menu closes

## LOG-24 · Spaces around the username at login are dropped

- Who: user · Display: both · Status: test
- Given a registered user "anette…" who is not logged in, on the Login page
- When they fill in their username with spaces around it and their password and click "Log in"
- Then the list page "/" opens with their username in the top bar

## LOG-25 · The tab title names the Login page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/login"
- Then the tab title is "Log in - Zentask"

## LOG-26 · The "session expired" message does not follow to the Register page

- Who: user · Display: both · Status: test
- Given the user is on "/" and their session has expired, so the next todo request answers 401, and an action on a
  todo has led them to the Login page with "Your session has expired. Please log in again."
- When they click "Register"
- Then the Register page opens without the message
- When they click "Log in"
- Then the Login page opens without the message
- When the message is shown on the Login page again after another expired session, and they click "Register" and then
  go back in the browser
- Then the Register page and then the Login page are shown, both without the message

## LOG-27 · "Dismiss" closes a message shown above the page

- Who: user · Display: both · Status: test
- Given the Login page shows "Your session has expired. Please log in again." after an expired session
- When they click "Dismiss" next to it
- Then the message disappears and the form stays
- When they log in again and a logout fails on the network with "Something went wrong. Please try again." under the
  top bar
- And they click "Dismiss" next to it
- Then the message disappears and they stay on "/" with the top bar

## LOG-28 · A logout that works after a failed one leads to the Login page without a message

- Who: user · Display: both · Status: test
- Given the user is logged in on the list page and the logout request fails on the network
- When they click "Log out" in the menu under their username
- Then "Something went wrong. Please try again." is shown under the top bar
- When the network works again and they click "Log out" once more
- Then the Login page "/login" opens with no message

## LOG-29 · A long username is cut short in the top bar of a phone

- Who: user · Display: mobile · Status: test
- Given a registered user whose username is 50 characters long, without spaces
- When they log in
- Then the top bar shows the beginning of the username ending with "…", next to the whole "Zentask" logo
- And for screen readers the button with the username, which opens the menu, is named with the whole username
- And the page does not scroll sideways
