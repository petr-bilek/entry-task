# Register — /register

A visitor creates an account with a username and password and is logged in right away.
Access: a visitor sees the form; a logged-in user is sent to the list (route guards are the Login page's stories,
LOG-08).
Data: a new username unique per test; for a taken username, a user registered by the test through the API.
Inputs: the session cookie (read through `GET /api/me` once on start); the URL path.
Backend: username and password rules (3–50 characters of `A-Za-z0-9._-`, trimmed; password at least 8 characters;
taken regardless of case) are covered by `backend/tests/User/RegistrationTest.php`. The form is the same component
as on the Login page: mandatory fields, the eye, the disabled button, Enter, a new attempt replacing the old message and
a server error are the Login page's stories (LOG-02, LOG-03, LOG-05, LOG-12, LOG-13, LOG-17, LOG-21).

## REG-01 · A visitor registers and is logged in

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username and a password of 8 characters and click "Register"
- Then the list page "/" opens with the top bar showing the new username
- And after a reload they are still logged in

## REG-02 · A taken username shows "This username is already taken."

- Who: visitor · Display: both · Status: test
- Given a user "anette…" exists and the visitor is on the Register page
- When they fill in the same username and a valid password and click "Register"
- Then "This username is already taken." is shown at "Username" and the focus is in "Username"
- And the page stays on "/register"

## REG-03 · A too short username shows the rule at "Username"

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in the username "ab" and a valid password and click "Register"
- Then "This value is too short. It should have 3 characters or more." is shown at "Username"
- And the page stays on "/register"

## REG-04 · A reloaded Register page stays the Register page

- Who: visitor · Display: both · Status: test
- Given the visitor is not logged in
- When they open "/register" and reload the page
- Then the Register page "Create your account!" is still shown on "/register"

## REG-05 · A too short password shows the rule at "Password"

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page
- When they fill in a new username and the password "short" and click "Register"
- Then "This value is too short. It should have 8 characters or more." is shown at "Password" and the focus is in
  "Password"

## REG-06 · A rule outside the form fields shows the general error

- Who: visitor · Display: both · Status: test
- Given the visitor is on the Register page and the registration answers 422 with a rule that belongs to no field of
  the form
- When they fill in a new username and a valid password and click "Register"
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
- Then "Password" asks for a new password (autocomplete "new-password") and "Username" for the username
  (autocomplete "username"), so a password manager offers to generate and save one

## REG-09 · Spaces around a new username are dropped

- Who: visitor · Display: both · Status: elsewhere — backend/tests/User/RegistrationTest.php › "testRegistersWithTrimmedUsernameAndLogsIn"
- Given the visitor is on the Register page
- When they register with spaces around a new username
- Then they are logged in under the username without the spaces
