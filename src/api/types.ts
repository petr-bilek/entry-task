export type User = {id: string; username: string};

export type Todo = {key: string; title: string; description: string; done: boolean};

export type TodoInput = {title: string; description?: string};

export type Credentials = {username: string; password: string};

export type Registration = Credentials & {passwordConfirmation: string};

export type Violation = {propertyPath: string; title: string};

// application/problem+json; a 422 adds violations.
export type Problem = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  violations?: Violation[];
};
