# Register — /register

A visitor creates an account with a username and a password typed twice and is logged in right away. The rules of
the username and the password are shown under their fields before the first attempt.
Access: a visitor sees the form; a logged-in user is sent to the list (route guards are the Login page's stories,
LOG-08).
Data: a new username unique per test; for a taken username, a user registered by the test through the API. "A valid
password in both fields" is the same password of at least 8 characters in "Password" and "Confirm password".
Inputs: the session cookie (read through `GET /api/me` once on start); the URL path.
Backend: username and password rules (3–50 characters of `A-Za-z0-9._-`, trimmed; password at least 8 characters;
taken regardless of case; the confirmation identical to the password as typed, without echoing either) are covered by
`backend/tests/User/RegistrationTest.php`; the message for other characters, also with diacritics ("Use only
letters a–z without accents, digits, dots, underscores and hyphens."), by "testUsernameCharacterRuleHasOwnMessage". The form is the same component as on the Login page: mandatory fields, the
eye (LOG-05; the own eye of "Confirm password" is REG-16), the disabled button, Enter, a new attempt replacing the old message and a
server error are the Login page's stories (LOG-02, LOG-03, LOG-05, LOG-12, LOG-13, LOG-17, LOG-21). The rules under the
fields and "Confirm password" are on the Register page only.

## REG-01 · A visitor registers and is logged in

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username, a password of 8 characters and the same password in "Confirm password" and click
  "Register"
- Then the list page "/" opens with the top bar showing the new username
- And after a reload they are still logged in

## REG-02 · A taken username shows "This username is already taken."

- Who: visitor · Display: both · Status: test
- Given a user "anette…" exists and the visitor is on the Register page
- When they fill in the same username and a valid password in both fields and click "Register"
- Then "This username is already taken." is shown at "Username" and the focus is in "Username"
- And the page stays on "/register"

## REG-03 · A too short username shows the rule at "Username"

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in the username "ab" and a valid password in both fields and click "Register"
- Then "This value is too short. It should have 3 characters or more." is shown at "Username" in place of the rule
  "3–50 characters: letters a–z without accents, digits, dots, underscores and hyphens."
- And the page stays on "/register"

## REG-04 · A reloaded Register page stays the Register page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/register" and reload the page
- Then the Register page "Create your account!" is still shown on "/register"

## REG-05 · A too short password shows the rule at "Password"

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username and the password "short" in both fields and click "Register"
- Then "This value is too short. It should have 8 characters or more." is shown at "Password" in place of the rule
  "At least 8 characters." and the focus is in "Password"

## REG-06 · A rule outside the form fields shows the general error

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page and the registration answers 422 with a rule that belongs to no field of
  the form
- When they fill in a new username and a valid password in both fields and click "Register"
- Then "Something went wrong. Please try again." is shown above the form and the focus is on that message
- And the page stays on "/register"

## REG-07 · "Log in" leads to the Login page

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they click "Log in" in "Already have an account? Log in"
- Then the Login page "/login" opens

## REG-08 · The password field asks the browser for a new password

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- Then "Password" and "Confirm password" ask for a new password (autocomplete "new-password") and "Username" for the
  username (autocomplete "username"), so a password manager offers to generate and save one

## REG-09 · Spaces around a new username are dropped

- Who: visitor · Display: both · Status: elsewhere — backend/tests/User/RegistrationTest.php › "testRegistersWithTrimmedUsernameAndLogsIn"
- Given the visitor is on the Register page
- When they register with spaces around a new username
- Then they are logged in under the username without the spaces

## REG-10 · The tab title names the Register page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/register"
- Then the tab title is "Register - Zentask"

## REG-11 · The rules are shown under "Username" and "Password" before the first attempt

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/register"
- Then "3–50 characters: letters a–z without accents, digits, dots, underscores and hyphens." is shown under "Username" and "At least 8
  characters." under "Password", each read as the description of its field
- And nothing is shown under "Confirm password"

## REG-12 · A different password in "Confirm password" shows "The passwords do not match."

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username, a valid password and a different one in "Confirm password" and click "Register"
- Then "The passwords do not match." is shown at "Confirm password" and the focus is in "Confirm password"
- And the page stays on "/register"

## REG-13 · An empty "Confirm password" shows "The field is mandatory" without a request

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username and a valid password, leave "Confirm password" empty and click "Register"
- Then "The field is mandatory" is shown at "Confirm password" and the focus is in "Confirm password"
- And no registration request is sent and the page stays on "/register"

## REG-14 · Both password errors are shown at once and the focus is in "Password"

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username, "short" in "Password" and "shorx" in "Confirm password" and click "Register"
- Then "This value is too short. It should have 8 characters or more." is shown at "Password" and "The passwords do
  not match." at "Confirm password"
- And the focus is in "Password"

## REG-15 · The rule comes back under "Username" once its error is gone

- Who: visitor · Display: both · Status: test
- Given "This value is too short. It should have 3 characters or more." is shown at "Username" on the Register page
- When the visitor changes the username to a valid one, empties "Confirm password" and clicks "Register"
- Then "3–50 characters: letters a–z without accents, digits, dots, underscores and hyphens." is shown under "Username" again

## REG-16 · The eye at "Confirm password" shows and hides only that password

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page and has typed a password in "Password" and another in "Confirm password"
- When they click "Show password" at "Confirm password"
- Then "Confirm password" shows its password, the button reads "Hide password" and "Password" stays hidden
- And a second click hides the password in "Confirm password" again
