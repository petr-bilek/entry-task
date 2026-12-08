# Todo detail — /todos/{key}

A logged-in user opens one of their todos from the list and sees it whole: title, key and the full description. From
here they switch it between done and not done, delete it, or go on to edit it.
The top bar above the page is the Login page's (LOG-01, LOG-14); a visitor is sent to "/login" by the same route guard
as on the list (LOG-06).
Access: a logged-in user sees and changes only their own todos; another user's key reads as a missing one.
Data: users registered by the test through the API, with todos created by the test through the API
(`POST /api/todos`, then `POST /api/todos/{key}/complete` for a done one); a fresh user's todos get the keys
"ZEN00001", "ZEN00002"… in the order of creation.
Inputs: the key in the URL; the session cookie (the user from `GET /api/me` is sent as `X-User-Id` with every todo
request).
Backend: reading, completing, uncompleting and deleting a todo are covered by `backend/tests/Todo/TodoTest.php`
("testShowsTodoByKey", "testCompleteAndIncompleteAreRepeatable", "testDeletesTodo", "testWriteToMissingKeyIsNotFound");
that another user's key answers 404 like a missing one by `backend/tests/Todo/TodoIsolationTest.php` ›
"testKeyOfAnotherUserIsNotFound".
"Edit" is a way out to the todo form (B5), a story of that page. The message about another user's session in another
tab is shown by the app on any page; on the detail it is DET-22, on the form a story of B5.

## DET-01 · A click on a todo in the list opens its detail with the whole description

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" with the description "Two litres", "Semi-skimmed", an empty line and "From the
  shop on the corner" on four lines, and it is the second todo they created
- When they open "/" and click "Buy milk"
- Then "/todos/ZEN00002" opens with the heading "Buy milk", the key "ZEN00002" and the description on its lines,
  the empty line included
- And it shows "Edit", "Mark as completed" and "Delete"

## DET-02 · A todo without a description says so

- Who: user · Display: both · Status: test
- Given the user has a todo "Water the plants" without a description
- When they open its detail
- Then the page shows "No description." under the heading "Water the plants"

## DET-03 · "Mark as completed" and "Mark as incomplete" switch the todo and stay on the detail

- Who: user · Display: both · Status: test
- Given the user is on the detail of their todo "Buy milk", not done
- When they click "Mark as completed"
- Then the button reads "Mark as incomplete", and the page stays on the detail
- When they click "Mark as incomplete"
- Then the button reads "Mark as completed"
- When they click "Mark as completed" again and then the back button
- Then the list shows "Buy milk" in "Completed"

## DET-04 · "Delete" deletes the todo and leads to the list

- Who: user · Display: both · Status: test
- Given the user has two todos "Buy milk" and "Call Anna" and has opened the detail of "Buy milk" from the list
- When they click "Delete"
- Then the list "/" opens with "Call Anna" and without "Buy milk"
- And "Task not found" is never shown on the way, nor "Buy milk" on the list
- When they go back in the browser
- Then "Task not found" is not shown
- And after a reload of "/" "Buy milk" is still gone

## DET-05 · The back button leads to the list

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and is on its detail
- When they click the back button "Back"
- Then the list "/" opens with "Buy milk" in "To-do"

## DET-06 · A missing key shows "Task not found" with the way back

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and no todo "ZEN09999"
- When they open "/todos/ZEN09999"
- Then the page shows the heading "Task not found" with the back button, and no "Try again"
- When they click the back button
- Then the list "/" opens with "Buy milk"

## DET-07 · Another user's key shows "Task not found" like a missing one

- Who: user · Display: both · Status: test
- Given user B has todos "ZEN00001" and "ZEN00002", and user A has only "ZEN00001" "Buy milk"
- When A opens "/todos/ZEN00002"
- Then the page shows the heading "Task not found" with the back button, and nothing of B's todo

## DET-08 · A long title and description wrap within the screen

- Who: user · Display: both · Status: test
- Given the user has a todo whose title and description are long, the description with a word longer than the screen
  is wide
- When they open its detail
- Then the title and the description wrap and the page does not scroll sideways

## DET-09 · The detail shows "Loading…" until it arrives

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") and the answer with the todo is delayed
- When they open its detail
- Then a loading indicator is shown (named "Loading…" for screen readers), and no heading
- And the tab title is "ZEN00001 - Zentask"
- And after the answer the heading "Buy milk" is shown

## DET-10 · A failed load offers "Try again"

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" and loading it fails with a server error
- When they open its detail
- Then "Something went wrong. Please try again." is shown with a "Try again" button, and no "Task not found"
- When loading works again and they click "Try again"
- Then the message disappears and the heading "Buy milk" is shown

## DET-11 · A failed action shows a message above the todo and keeps it

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk", not done, and completing a todo fails with a server error
- When they click "Mark as completed"
- Then "Something went wrong. Please try again." is shown above the heading "Buy milk"
- And the button still reads "Mark as completed"
- When completing works again and they click "Mark as completed"
- Then the message disappears and the button reads "Mark as incomplete"

## DET-12 · The actions are blocked while one runs

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" and the answer to completing a todo is delayed
- When they click "Mark as completed"
- Then "Mark as completed" and "Delete" are disabled until the answer and the reloaded todo arrive
- And then the button reads "Mark as incomplete" and both are enabled again

## DET-13 · An action on a todo deleted meanwhile shows "Task not found"

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" and it is deleted meanwhile through the API
- When they click "Mark as completed"
- Then the page shows the heading "Task not found" with the back button
- And the tab title is "Task not found - Zentask"

## DET-14 · An expired session leads to the Login page and says so

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" and their session has expired, so the next todo request answers 401
- When they click "Mark as completed"
- Then the Login page "/login" opens with "Your session has expired. Please log in again."

## DET-15 · The tab title names the todo

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk"
- When they open its detail
- Then the tab title is "Buy milk - Zentask"
- When they open "/todos/ZEN09999"
- Then the tab title is "Task not found - Zentask"

## DET-16 · A failed reload after an action offers "Try again" above the todo

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk", not done, and reloading the todo after an action fails with a server
  error
- When they click "Mark as completed"
- Then "Something went wrong. Please try again." is shown with a "Try again" button above the heading "Buy milk"
- When loading works again and they click "Try again"
- Then the message disappears and the button reads "Mark as incomplete"

## DET-17 · A failed delete keeps the todo and says so

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" ("ZEN00001") and deleting a todo fails with a server error
- When they click "Delete"
- Then "Something went wrong. Please try again." is shown above the heading "Buy milk"
- And the page stays on "/todos/ZEN00001"

## DET-18 · The actions work from the keyboard

- Who: user · Display: desktop · Status: test
- Given the user is on the detail of "Buy milk", not done
- When they move the focus with Tab from the back button on
- Then it goes to "Edit", then "Mark as completed", then "Delete"
- When they move the focus back to "Mark as completed" and press Enter
- Then the button reads "Mark as incomplete"

## DET-19 · A visitor opening a todo is sent to the Login page

- Who: visitor · Display: both · Status: test
- Given a visitor who is not logged in
- When they open "/todos/ZEN00001"
- Then the Login page "/login" opens

## DET-20 · A click on the description of a todo in the list opens its detail too

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") with the description "Two litres"
- When they open "/" and click "Two litres"
- Then "/todos/ZEN00001" opens with the heading "Buy milk"

## DET-21 · On a phone "Edit" and "Delete" take the whole width

- Who: user · Display: mobile · Status: test
- Given the user is on the detail of "Buy milk" on a phone
- When the page shows its actions
- Then "Edit" and "Delete" are each as wide as the content of the card, and "Mark as completed" is between them

## DET-22 · A todo open in a tab of the previous user leads to the current user's list

- Who: user · Display: desktop · Status: test
- Given user A has a todo "Buy milk" ("ZEN00001") open in one tab, and user B has a todo "Call Anna" ("ZEN00001")
- When in a second tab of the same browser A logs out and B logs in, and in the first tab they click "Delete"
- Then the first tab shows the list "/" with "Hello <B's username>!" and "Call Anna", and "You are signed in as
  another user in another tab. Nothing was saved." above it
- And B's todo "Call Anna" still exists, done or not as before

## DET-23 · A running delete blocks the actions and is sent once

- Who: user · Display: both · Status: test
- Given the user is on the detail of "Buy milk" and the answer to deleting a todo is delayed
- When they double-click "Delete"
- Then "Mark as completed" and "Delete" are disabled until the answer arrives
- And only one delete request is sent, and the list "/" opens without "Buy milk"

## DET-24 · Leaving the detail before the delete finishes keeps the user where they went

- Who: user · Display: both · Status: test
- Given the user has todos "Buy milk" and "Call Anna", is on the detail of "Buy milk", and the answer to deleting a
  todo is delayed
- When they click "Delete" and then the back button before the answer
- Then after the answer they stay on the list "/" with "Call Anna" and without "Buy milk"
- When they open the detail of "Call Anna", click "Delete" with the answer delayed, and then "Edit" before the answer
- Then after the answer they stay on the edit "/todos/<key of Call Anna>/edit"
- And back on the list neither "Buy milk" nor "Call Anna" is shown

## DET-25 · A deleted todo is not shown again on the way back to it

- Who: user · Display: both · Status: test
- Given the user has opened the detail of "Buy milk" from the list, gone to the list with the back button and opened
  "Buy milk" again
- When they click "Delete" and the list "/" opens, and they go back in the browser to the first detail of "Buy milk",
  with the answer with the todo delayed
- Then until the answer neither "Buy milk" nor "Delete" is shown, only "Loading…"
- And after it the page shows "Task not found"

## DET-26 · "Delete" on an address with a slash at the end leads to the list too

- Who: user · Display: both · Status: test
- Given the user has todos "Buy milk" ("ZEN00001") and "Call Anna"
- When they open "/todos/ZEN00001/" (with a slash at the end) and click "Delete"
- Then the list "/" opens with "Call Anna" and without "Buy milk", and "Task not found" is never shown on the way

## DET-27 · A click in the open "More" menu of a todo in the list does not open its detail

- Who: user · Display: both · Status: test
- Given the user has a todo "Buy milk" ("ZEN00001") on "/" and has opened its "More" menu
- When they click inside the menu beside its buttons, on its edge
- Then the page stays on "/" and the menu stays open
