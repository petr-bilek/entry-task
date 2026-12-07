import type {Todo} from '../api/types';

// The list sections To-do and Completed, each in the order of the input.
export const splitTodos = (todos: Todo[]) => ({
  todo: todos.filter((todo) => !todo.done),
  completed: todos.filter((todo) => todo.done),
});
