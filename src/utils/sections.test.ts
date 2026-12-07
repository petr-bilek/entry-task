import type {Todo} from '../api/types';
import {splitTodos} from './sections';

const todo = (key: string, done: boolean): Todo => ({key, title: key, description: '', done});

test('splits todos into To-do and Completed keeping the input order', () => {
  const {todo: open, completed} = splitTodos([
    todo('ZEN00001', false),
    todo('ZEN00002', true),
    todo('ZEN00003', false),
  ]);

  expect(open.map((item) => item.key)).toEqual(['ZEN00001', 'ZEN00003']);
  expect(completed.map((item) => item.key)).toEqual(['ZEN00002']);
});
