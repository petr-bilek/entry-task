# Todo form — /todos/new, /todos/{key}/edit

A logged-in user creates a todo with a name and an optional description, or changes the name and description of one
of their todos. Both forms lead back to the list, saved or not.
The top bar above the page is the Login page's (LOG-01, LOG-14); a visitor is sent to "/login" by the same route guard
as on the list (LOG-06).
Access: a logged-in user creates todos for themselves and edits only their own; another user's key reads as a missing
one (`backend/tests/Todo/TodoIsolationTest.php` › "testKeyOfAnotherUserIsNotFound").
Data: users registered by the test through the API, with todos created by the test through the API
(`POST /api/todos`); a fresh user's todos get the keys "ZEN00001", "ZEN00002"… in the order of creation.
Inputs: the key in the URL of the edit; the session cookie (the user from `GET /api/me` is sent as `X-User-Id` with
every todo request).
Backend: creating a todo and the rules of the name and the description (not blank, at most 255 and 10000 characters,
trimmed) are covered by `backend/tests/Todo/TodoTest.php` ("testCreatesTrimmedTodo", "testFieldRules"), updating one
and its errors (404 for a missing key, 422) by "testUpdateErrors"; that a request naming another user in `X-User-Id`
answers 409 and changes nothing by `backend/tests/Todo/TodoIsolationTest.php`
("testOtherUserIdIsConflictAndChangesNothing" for update, "testOtherUserIdIsConflictOnEveryEndpoint" for create).
The ways in ("Add task" and "Edit" in "More" on the list, "Edit" on the detail) are stories of this page. The message
about another user's session in another tab is shown by the app on any page; on the detail it is DET-22, on the form
FORM-10, FORM-11, FORM-24 and FORM-30. Closing the "session expired" message is LOG-26 and LOG-27.

## FORM-01 · "Add task" opens an empty form and "Create task" adds the todo to the list

- Who: user · Display: both · Status: test
- Given the user has todos "Call Anna" ("ZEN00001") and "Water the plants" ("ZEN00002")
- When they open "/" and click "Add task"
- Then "/todos/new" opens with the heading "New task", an empty "Task name" and an empty "Description (Optional)"
- When they type "Buy milk" as the name and "Two litres" and "Semi-skimmed" on two lines as the description, and
  click "Create task"
- Then the list "/" opens with "Buy milk" and the key "ZEN00003" in "To-do", after "Water the plants"
- When they open "Buy milk"
- Then its detail shows "Two litres" and "Semi-skimmed" on two lines

## FORM-02 · An empty name shows "The field is mandatory" without a request

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new"
- When they click "Create task" with "Task name" empty
- Then "The field is mandatory" is shown at "Task name", the focus is in "Task name", and no todo request is sent
- When they type only spaces as the name and click "Create task"
- Then "The field is mandatory" is still shown and no todo request is sent

## FORM-03 · A double click on "Create task" creates one todo

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new" with the name "Buy milk", and the answer to creating a todo is delayed
- When they double-click "Create task"
- Then "Create task" is disabled until the answer arrives
- And only one create request is sent, and the list "/" shows "Buy milk" once

## FORM-04 · A too long name shows the rule at "Task name"

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new"
- When they type a name of 256 characters and the description "Two litres", and click "Create task"
- Then "This value is too long. It should have 255 characters or less." is shown at "Task name", and the focus is in
  "Task name"
- And the page stays on "/todos/new" with both values as typed

## FORM-05 · "Cancel" leads to the list without a new todo

- Who: user · Display: both · Status: test
- Given the user has a todo "Call Anna" and is on "/todos/new" with the name "Buy milk" typed
- When they click "Cancel"
- Then the list "/" opens with "Call Anna" and without "Buy milk"
- When they open "/todos/new" again, type "Water the plants", the answer to creating a todo is delayed, and they click
  "Create task", then "Cancel" and then "Call Anna" before the answer
- Then after the answer they stay on the detail of "Call Anna"
- And back on the list "Water the plants" is shown (the todo was created)

## FORM-06 · "Edit" in "More" opens the todo in the form and "Save changes" saves it

- Who: user · Display: both · Status: test
- Given the user has todos "Call Anna" ("ZEN00001") and "Buy milk" ("ZEN00002") with the description "Two litres"
- When they open "/", open "More" of "Buy milk" and click "Edit"
- Then "/todos/ZEN00002/edit" opens with the heading "Buy milk", the key "ZEN00002", "Buy milk" in "Task name" and
  "Two litres" in "Description (Optional)"
- When they change the name to "Buy oat milk" and click "Save changes"
- Then the list "/" opens with "Buy oat milk" ("ZEN00002") in "To-do" and without "Buy milk", and "Call Anna" unchanged

## FORM-07 · "Edit" on the detail opens the form with the values of the todo

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") with the description "Two litres" and "Semi-skimmed" on two lines
- When they open its detail and click "Edit"
- Then "/todos/ZEN00001/edit" opens with "Buy milk" in "Task name" and both lines of the description in
  "Description (Optional)"

## FORM-08 · "Discard changes" leads to the list with the todo unchanged

- Who: user · Display: both · Status: test
- Given the user is on the edit of their todo "Buy milk" and has changed the name to "Buy oat milk"
- When they click "Discard changes"
- Then the list "/" opens with "Buy milk" and without "Buy oat milk"

## FORM-09 · A missing key in the edit shows "Task not found" with the way back

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and no todo "ZEN09999"
- When they open "/todos/ZEN09999/edit"
- Then the page shows the heading "Task not found" with the back button, and no "Task name" and no "Try again"
- And the tab title is "Task not found - Zentask"
- When they click the back button
- Then the list "/" opens with "Buy milk"
- When they open "/todos/a%3Fb/edit" (a key with a question mark)
- Then the page shows the heading "Task not found" too
- When they open "/todos/ZEN00001%3Fx/edit" (the key of "Buy milk" followed by a question mark and "x")
- Then the page shows the heading "Task not found" too, and no "Task name"

## FORM-10 · Saving the edit in a tab of the previous user saves nothing and leads to the current user's list

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") open in the edit in one tab with the name changed to "Buy oat
  milk", and user B has a todo "Call Anna" ("ZEN00001")
- When in a second tab of the same browser A logs out and B logs in through the Login page, and in the first tab they
  click "Save changes"
- Then the first tab shows the list "/" with "Hello <B's username>!" and "Call Anna", and "You are signed in as
  another user in another tab. Nothing was saved." above it
- And the list never shows A's "Buy milk" on the way
- And B's todo "Call Anna" and A's todo "Buy milk" are unchanged
- When they click "Dismiss"
- Then the message disappears and the list stays

## FORM-11 · Creating a todo in a tab of the previous user saves nothing, even after the tab comes back to front

- Who: user · Display: desktop · Status: test
- Given user A is on "/todos/new" in one tab with the name "Buy milk" typed
- When in a second tab of the same browser A logs out and B logs in through the Login page, the first tab comes back
  to the front, and they click "Create task" there
- Then from B's login until that click the first tab asks no `GET /api/me`, and the create request carries A's id in
  `X-User-Id` and is answered 409 with the type "urn:zentask:problem:session-user-mismatch"
- And the first tab shows "You are signed in as another user in another tab. Nothing was saved.", and asks
  `GET /api/me` again and shows the list "/" with "Hello <B's username>!"
- And B has no todo "Buy milk"

## FORM-12 · The tab title names the form

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001")
- When they open "/todos/new"
- Then the tab title is "New task - Zentask"
- When they open "/todos/ZEN00001/edit"
- Then the tab title is "Edit Buy milk - Zentask"

## FORM-13 · The back button leads to the list without saving

- Who: user · Display: both · Status: test
- Given the user is on the edit of their todo "Buy milk" and has changed the name to "Buy oat milk"
- When they click the back button "Back"
- Then the list "/" opens with "Buy milk" and without "Buy oat milk"

## FORM-14 · The edit shows "Loading…" until the todo arrives

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") and the answer with the todo is delayed
- When they open "/todos/ZEN00001/edit"
- Then a loading indicator is shown (named "Loading…" for screen readers), and no "Task name"
- And the tab title is "Edit ZEN00001 - Zentask"
- And after the answer "Task name" holds "Buy milk"

## FORM-15 · A failed load of the edit offers "Try again" and no values from before

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk", the name is changed to "Buy oat milk" meanwhile through the API, and
  loading a todo fails with a server error
- When they click "Edit"
- Then "Something went wrong. Please try again." is shown with a "Try again" button, and no "Task name" and no "Task
  not found"
- When loading works again and they click "Try again"
- Then the message disappears and "Task name" holds "Buy oat milk"
- When they open the edit of "Buy milk" directly by its address while loading fails again
- Then the same message with "Try again" is shown, and no "Task name"

## FORM-16 · A failed save shows a message above the form and keeps the values

- Who: user · Display: both · Status: test
- Given the user is on the edit of "Buy milk" with the name changed to "Buy oat milk", and updating a todo fails with
  a server error
- When they click "Save changes"
- Then "Something went wrong. Please try again." is shown above the form and has the focus
- And "Task name" still holds "Buy oat milk" and the page stays on the edit
- When updating works again and they click "Save changes"
- Then the list "/" opens with "Buy oat milk"

## FORM-17 · An expired session at saving leads to the Login page and says so

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new" with the name "Buy milk" and their session has expired, so the next todo request
  answers 401
- When they click "Create task"
- Then the Login page "/login" opens with "Your session has expired. Please log in again."

## FORM-18 · Saving a todo deleted meanwhile shows "Task not found"

- Who: user · Display: both · Status: test
- Given the user is on the edit of "Buy milk" and it is deleted meanwhile through the API
- When they click "Save changes"
- Then the page shows the heading "Task not found" with the back button
- And no todo "Buy milk" appears on the list "/"

## FORM-19 · The form works from the keyboard

- Who: user · Display: desktop · Status: test
- Given the user is on "/todos/new"
- When they move the focus with Tab from the back button on
- Then it goes to "Task name", then "Description (Optional)", then "Cancel", then "Create task"
- When they type "Buy milk" in "Task name", then "Two litres" in "Description (Optional)" and press Enter there
- Then the page stays on "/todos/new" and the description gets a new line
- When they press Enter in "Task name"
- Then the list "/" opens with "Buy milk"

## FORM-20 · On a phone the buttons take the whole width, "Create task" on top

- Who: user · Display: mobile · Status: test
- Given the user is on "/todos/new" on a phone
- When the page shows its buttons
- Then "Create task" and "Cancel" are each as wide as the content of the card, and "Create task" is above "Cancel"

## FORM-21 · A long title in the heading of the edit wraps within the screen

- Who: user · Display: both · Status: test
- Given the user has a todo whose title is long, with a word longer than the screen is wide
- When they open its edit
- Then the heading wraps and the page does not scroll sideways

## FORM-22 · A too long description shows the rule at "Description (Optional)"

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new"
- When they type the name "Buy milk" and a description of 10001 characters, and click "Create task"
- Then "This value is too long. It should have 10000 characters or less." is shown at "Description (Optional)", and
  the focus is in "Description (Optional)"
- And the page stays on "/todos/new"

## FORM-23 · A visitor opening the form is sent to the Login page

- Who: visitor · Display: both · Status: test
- Given a visitor who is not logged in
- When they open "/todos/new", and then "/todos/ZEN00001/edit"
- Then the Login page "/login" opens each time

## FORM-24 · An edit in a tab of the previous user that comes back to the front leads to the current user's list

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") open in the edit in one tab with the name changed to "Buy oat
  milk", and user B has a todo "Call Anna" ("ZEN00001")
- When in a second tab of the same browser A logs out and B logs in through the Login page, and the first tab comes
  back to the front
- Then without any save request the first tab shows the list "/" with "Hello <B's username>!" and "Call Anna", and
  "You are signed in as another user in another tab. Nothing was saved." above it
- And B's todo "Call Anna" and A's todo "Buy milk" are unchanged

## FORM-25 · Going back to a saved edit shows the saved values

- Who: user · Display: both · Status: test
- Given the user has changed the name of "Buy milk" to "Buy oat milk" in the edit and clicked "Save changes"
- When the list "/" has opened and they go back in the browser
- Then the edit shows "Buy oat milk" in the heading and in "Task name"

## FORM-26 · An expired session while loading the edit leads to the Login page and says so

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") and their session has expired, so the next todo request answers
  401
- When they open "/todos/ZEN00001/edit"
- Then the Login page "/login" opens with "Your session has expired. Please log in again.", and no "Try again" is
  shown on the way

## FORM-27 · A failed reload after a failed save offers "Try again" above the form and keeps the values

- Who: user · Display: both · Status: test
- Given the user is on the edit of "Buy milk" with the name changed to "Buy oat milk", and both updating a todo and
  loading it fail with a server error
- When they click "Save changes"
- Then "Something went wrong. Please try again." is shown with a "Try again" button above the form, and "Task name"
  still holds "Buy oat milk"
- When loading works again and they click "Try again"
- Then the "Try again" message disappears and "Task name" still holds "Buy oat milk"

## FORM-28 · Another conflict at saving shows its text and stays on the form

- Who: user · Display: both · Status: test
- Given the user is on "/todos/new" with the name "Buy milk", and creating a todo answers 409 with the detail "No todo
  keys are left: 100000 does not fit in 5 digits." and no type of another user's session
- When they click "Create task"
- Then "No todo keys are left: 100000 does not fit in 5 digits." is shown above the form, and the page stays on
  "/todos/new" with "Buy milk" in "Task name"
- And no message about another tab is shown

## FORM-29 · The edit opened from the detail shows the current values

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" and the name is changed to "Buy oat milk" meanwhile through the API
- When they click "Edit"
- Then "Task name" holds "Buy oat milk"

## FORM-30 · Saving in a tab of the previous user when the user cannot be reloaded keeps the form

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") open in the edit in one tab with the name changed to "Buy oat
  milk", and in a second tab of the same browser A has logged out and user B has logged in
- And loading the logged-in user (`GET /api/me`) fails with a server error
- When they click "Save changes" in the first tab
- Then "Something went wrong. Please try again." is shown above the page
- And the first tab stays on the edit with "Buy oat milk" in "Task name", and sends no further todo request
- And A's todo "Buy milk" is unchanged
