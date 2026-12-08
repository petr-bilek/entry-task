# Todo list — /

A logged-in user sees their todos in two sections, To-do and Completed, switches a todo between them, and deletes it.
The top bar above the list is the Login page's (LOG-01, LOG-14, LOG-15, LOG-16, LOG-19, LOG-20, LOG-23), and so is
the general behaviour of the "More" menu (opening, closing, keyboard: LOG-15, LOG-19); this page describes only the
menu's items.
Access: a logged-in user sees and changes only their own todos; a visitor is sent to "/login" (LOG-06).
Data: a user registered by the test through the API, with todos created by the test through the API
(`POST /api/todos`, then `POST /api/todos/{key}/complete` for a done one); a fresh user's todos get the keys
"ZEN00001", "ZEN00002"… in the order of creation.
Inputs: the session cookie (the user from `GET /api/me` is sent as `X-User-Id` with every todo request); today's date
from the browser clock. No URL parameters.
Backend: the order of the list (by creation, not by key) is covered by `backend/tests/Todo/TodoTest.php` ›
"testListsTodosInOrderOfCreation" and "testListIsOrderedByIdNotByKey"; that a user never reads or changes another
user's todo by its key by `backend/tests/Todo/TodoIsolationTest.php` (that the next user's list holds none of the
previous user's todos is LIST-12); complete, incomplete and delete by `TodoTest.php`.
The ways out of the page are the stories of the pages they open: a click on a todo (todo detail, B4), "Edit" and
"Add task" (todo form, B5); the focus order from the top bar to "Add task" is LOG-23. The message about another
user's session in another tab is shown by the app on any page; on the list it is LIST-20 and LIST-21, on the todo
pages DET-22 and FORM-10.

## LIST-01 · A new user sees the greeting, today's date and the empty list

- Who: user · Display: both · Status: test
- Given a newly registered user "anette…" without todos, and today is 7 December 2026
- When they open "/"
- Then the page shows "Hello anette…!", "7 December 2026" and "Add task"
- And instead of the To-do section it shows "You are amazing!" and "There is no more task to do."
- And there is no "Completed" section

## LIST-02 · Todos are shown in their sections with key and description

- Who: user · Display: both · Status: test
- Given the user has three todos created in this order: "Buy milk" (description "Two litres"), "Call Anna" (done,
  description "About the trip") and "Water the plants" (no description)
- When they open "/"
- Then "To-do" lists "Buy milk" with "ZEN00001" and "Two litres", then "Water the plants" with "ZEN00003" and no
  description
- And "Completed" lists "Call Anna" with "ZEN00002" and "About the trip", its circle checked

## LIST-03 · The circle moves a todo to Completed and back

- Who: user · Display: both · Status: test
- Given the user has one todo "Buy milk", not done, on "/"
- When they click its circle
- Then "Buy milk" moves to "Completed" with its circle checked, and instead of the To-do section the page shows
  "You are amazing!"
- When they click its circle again
- Then "Buy milk" is back in "To-do" and the "Completed" section is gone
- And after a reload the todo is still in "To-do"

## LIST-04 · "More" offers the actions of the todo and "Complete" and "Mark as incomplete" move it

- Who: user · Display: both · Status: test
- Given the user has one todo "Buy milk", not done, on "/"
- When they click "More" at "Buy milk"
- Then the menu offers "Complete", "Edit" and "Delete", in this order
- When they click "Complete"
- Then "Buy milk" moves to "Completed"
- When they click "More" at "Buy milk" again
- Then the menu offers "Mark as incomplete", "Edit" and "Delete"
- When they click "Mark as incomplete"
- Then "Buy milk" is back in "To-do"

## LIST-05 · "Delete" removes the todo

- Who: user · Display: both · Status: test
- Given the user has two todos "Buy milk" and "Call Anna" on "/"
- When they click "More" at "Buy milk" and then "Delete"
- Then "Buy milk" disappears and "Call Anna" stays
- And after a reload "Buy milk" is still gone

## LIST-06 · A long description shows at most two lines

- Who: user · Display: both · Status: test
- Given the user has a todo whose description is long enough to wrap to five lines on the display
- When they open "/"
- Then its description takes at most two lines in the list

## LIST-07 · A failed load offers "Try again"

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and loading the list fails with a server error
- When they open "/"
- Then "Something went wrong. Please try again." is shown with a "Try again" button, and no list
- When loading works again and they click "Try again"
- Then the message disappears and "Buy milk" is shown in "To-do"

## LIST-08 · A failed action shows a message above the list and keeps the list

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" on "/" and completing a todo fails with a server error
- When they click the circle of "Buy milk"
- Then "Something went wrong. Please try again." is shown above the list
- And "Buy milk" stays in "To-do"

## LIST-09 · The list shows "Loading…" until it arrives

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and the answer with the list is delayed
- When they open "/"
- Then a loading indicator is shown (named "Loading…" for screen readers) under the greeting, and no list
- And after the answer "Buy milk" is shown in "To-do"

## LIST-10 · A todo is blocked while its action runs

- Who: user · Display: both · Status: test
- Given the user has two todos "Buy milk" and "Call Anna" on "/" and the answer to completing a todo is delayed
- When they click the circle of "Buy milk"
- Then the circle and "More" of "Buy milk" are disabled until the answer and the reloaded list arrive, while those of
  "Call Anna" stay enabled
- And after the reloaded list "Buy milk" is in "Completed" and enabled again

## LIST-11 · An expired session leads to the Login page and says so

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" on "/" and their session has expired, so the next todo request answers 401
- When they click the circle of "Buy milk"
- Then the Login page "/login" opens with "Your session has expired. Please log in again."
- When they log in again
- Then the list opens and the message is gone

## LIST-12 · The next user in the same tab never sees the previous user's todos

- Who: user · Display: both · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") and is on "/", and user B has no todos
- When A logs out in the menu under their username, B logs in in the same tab, and B's list is delayed
- Then while the list is loading, neither "Buy milk" nor "ZEN00001" is on the page
- And after the answer the page shows "Hello <B's username>!" and "You are amazing!"

## LIST-13 · The tab title names the list

- Who: user · Display: both · Status: test
- Given the user is logged in
- When they open "/"
- Then the tab title is "Tasks - Zentask"

## LIST-14 · The circle works from the keyboard

- Who: user · Display: both · Status: test
- Given the user has one todo "Buy milk", not done, on "/"
- When they move the focus to the circle of "Buy milk" with Tab and press Space
- Then "Buy milk" moves to "Completed" with its circle checked
- When they move the focus to the circle of "Buy milk" again and press Enter
- Then "Buy milk" is back in "To-do"

## LIST-15 · The next action removes the message of a failed one

- Who: user · Display: both · Status: test
- Given "Something went wrong. Please try again." is shown above the list after a failed action on "Buy milk"
- When completing works again and they click the circle of "Buy milk"
- Then the message disappears and "Buy milk" moves to "Completed"

## LIST-16 · A failed reload after an action offers "Try again" above the list

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" on "/" and reloading the list after an action fails with a server error
- When they click the circle of "Buy milk"
- Then "Something went wrong. Please try again." is shown with a "Try again" button above the list, which still shows
  "Buy milk" in "To-do"
- When loading works again and they click "Try again"
- Then the message disappears and "Buy milk" is in "Completed"

## LIST-17 · An action on a todo deleted meanwhile says it was not found

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") on "/" and it is deleted meanwhile through the API
- When they click "More" at "Buy milk" and then "Delete"
- Then "Todo "ZEN00001" was not found." is shown above the list
- And "Buy milk" disappears from the list

## LIST-18 · An expired session while loading the list leads to the Login page and says so

- Who: user · Display: both · Status: test
- Given the user is logged in and the session expires before the list loads, so `GET /api/todos` answers 401
- When they open "/"
- Then the Login page "/login" opens with "Your session has expired. Please log in again."

## LIST-19 · Logging out while an action runs shows no message about an expired session

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" on "/", and the answers to completing a todo and to the logout are delayed
- When they click the circle of "Buy milk", then "Log out" in the menu under their username, and the action answers
  401 before the logout finishes
- Then the Login page "/login" opens with no message

## LIST-20 · An action in a tab of the previous user changes nothing and leads to the current user's list

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") on "/" in one tab, and user B has a todo "Call Anna" ("ZEN00001")
- When in a second tab of the same browser A logs out and B logs in, and in the first tab they click the circle of
  "Buy milk"
- Then the first tab shows "Hello <B's username>!" and "Call Anna" in "To-do", and "You are signed in as another user
  in another tab. Nothing was saved." above the list
- And B's todo "Call Anna" and A's todo "Buy milk" are unchanged, neither of them done

## LIST-21 · A list reloaded in a tab of the previous user shows only the message about the other tab

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" on "/" in one tab, and user B has a todo "Call Anna"
- When in a second tab of the same browser A logs out and B logs in, the first tab comes back to the front and reloads
  the list, and the answer to `GET /api/me` is delayed
- Then until that answer the first tab shows no "Try again"
- And after it the first tab shows "Hello <B's username>!" and "Call Anna", and "You are signed in as another user in
  another tab. Nothing was saved." once, without "Try again"

## LIST-22 · A todo deleted from the list is not shown again on the way forward to its detail

- Who: user · Display: both · Status: test
- Given the user has opened the detail of "Buy milk" from the list and gone back to the list with the browser's back
  button
- When they click "More" at "Buy milk" and then "Delete", and once "Buy milk" has disappeared they go forward in the
  browser to its detail, with the answer with the todo delayed
- Then until the answer neither "Buy milk" nor "Delete" is shown, only "Loading…"
- And after it the page shows "Task not found"
