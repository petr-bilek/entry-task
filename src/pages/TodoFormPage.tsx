import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {type FormEvent, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link, useNavigate, useParams} from 'react-router';
import styled from 'styled-components';
import {ApiError} from '../api/client';
import {createTodo, getTodo, updateTodo} from '../api/todos';
import type {Todo} from '../api/types';
import forwardIcon from '../assets/icons/icon-forward.svg';
import {useAuth} from '../auth/AuthProvider';
import {Alert} from '../components/Alert';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Icon} from '../components/Icon';
import {Spinner} from '../components/Spinner';
import {TextField} from '../components/TextField';
import {
  type ErrorMessages,
  errorMessages,
  formErrorMessages,
  type Message,
  messageText,
} from '../utils/errorMessages';
import {Header, isSessionError} from './TodoDetailPage';

const Actions = styled.div`
  display: flex;
  gap: 12px;
  justify-content: space-between;
  margin-top: 8px;

  @media (max-width: 480px) {
    flex-direction: column-reverse;

    & > ${Button} {
      width: 100%;
    }
  }
`;

const FIELDS = ['title', 'description'];

// A new todo without one, the edit of the given todo with it.
function TodoForm({todo}: {todo?: Todo}) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuth().user!;
  const [errors, setErrors] = useState<ErrorMessages>({fields: {}});
  const form = useRef<HTMLFormElement>(null);
  const formAlert = useRef<HTMLDivElement>(null);
  const {mutate, isPending} = useMutation({
    mutationFn: (input: {title: string; description: string}) =>
      todo ? updateTodo(user.id, todo.key, input) : createTodo(user.id, input),
    // The list and the detail show the saved todo at once and reload when they mount; refetched here, the open edit
    // would load the todo once more for nothing.
    onSuccess: (saved) => {
      queryClient.setQueryData<Todo[]>(['todos'], (todos) =>
        todo
          ? todos?.map((other) => (other.key === saved.key ? saved : other))
          : todos && [...todos, saved]
      );
      queryClient.setQueryData(['todos', saved.key], saved);
      void queryClient.invalidateQueries({queryKey: ['todos'], refetchType: 'none'});
    },
    onError: (error) => {
      // A 401 and another user's session are AuthProvider's: it logs out or reloads the user and goes to the list.
      if (isSessionError(error)) return;
      setErrors(formErrorMessages(error, FIELDS));
      // The todo may be out of date (deleted meanwhile answers 404): reload it under the message.
      return queryClient.invalidateQueries({queryKey: ['todos']});
    },
  });

  // Only the name is mandatory here; lengths are the backend's (422), which also trims both texts.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title'));
    const description = String(data.get('description'));
    const fields: Record<string, Message> = {};
    if (!title.trim()) fields.title = {key: 'form.mandatory'};
    setErrors({fields});
    // Leads to the list only from the form: a user who left it while saving stays where they went.
    if (!Object.keys(fields).length)
      mutate({title, description}, {onSuccess: () => void navigate('/')});
  };

  // As in AuthPage: the focus goes to the first field with an error, or to the message of the form.
  useEffect(() => {
    const field = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (field ?? formAlert.current)?.focus();
  }, [errors]);

  const fieldError = (name: string) => {
    const message = errors.fields[name];
    return message && messageText(t, message);
  };

  return (
    <>
      <Header title={todo ? todo.title : t('todoForm.newTitle')} todoKey={todo?.key} />
      {errors.message && (
        <Alert ref={formAlert} tabIndex={-1}>
          {messageText(t, errors.message)}
        </Alert>
      )}
      <form ref={form} noValidate onSubmit={submit}>
        <TextField
          id="title"
          name="title"
          label={t('todoForm.name')}
          defaultValue={todo?.title}
          required
          error={fieldError('title')}
        />
        <TextField
          id="description"
          name="description"
          label={t('todoForm.description')}
          defaultValue={todo?.description}
          multiline
          error={fieldError('description')}
        />
        <Actions>
          <Button as={Link} to="/" $variant="ghost">
            {t(todo ? 'todoForm.discard' : 'todoForm.cancel')}
          </Button>
          <Button type="submit" disabled={isPending}>
            {t(todo ? 'todoForm.save' : 'todoForm.create')}
            <Icon $src={forwardIcon} />
          </Button>
        </Actions>
      </form>
    </>
  );
}

export function TodoFormPage() {
  const {t} = useTranslation();
  const user = useAuth().user!;
  const key = useParams().key;
  const todo = useQuery({
    queryKey: ['todos', key],
    queryFn: () => getTodo(user.id, key!),
    enabled: key !== undefined,
  });
  const notFound = todo.error instanceof ApiError && todo.error.status === 404;
  // The fields take the values of this page's own successful load, not of the cache (the todo may have changed in
  // another tab) and not of the cache next to a failed load (a save would overwrite newer values).
  const [mountedAt] = useState(Date.now);

  if (key === undefined) {
    return (
      <Card>
        <title>{t('todoForm.documentTitleNew')}</title>
        <TodoForm key="new" />
      </Card>
    );
  }

  if (notFound) {
    return (
      <Card>
        <title>{t('todoDetail.documentTitle', {title: t('todoDetail.notFound')})}</title>
        <Header title={t('todoDetail.notFound')} />
      </Card>
    );
  }

  // As on the detail: a failed load or reload offers "Try again", above the form when there is one.
  const loadError = todo.isError && !todo.isFetching && !isSessionError(todo.error) && (
    <Alert
      action={
        <Button $variant="ghost" onClick={() => void todo.refetch()}>
          {t('common.tryAgain')}
        </Button>
      }
    >
      {messageText(t, errorMessages(todo.error).message!)}
    </Alert>
  );

  return (
    <Card>
      <title>{t('todoForm.documentTitleEdit', {title: todo.data?.title ?? key})}</title>
      {loadError}
      {/* Once shown, the form stays: a later reload (focus, after a failed save) leaves what the user typed. */}
      {todo.data && todo.dataUpdatedAt >= mountedAt ? (
        // Keyed: another todo starts with its own values, not with those typed for the previous one.
        <TodoForm key={key} todo={todo.data} />
      ) : (
        todo.isFetching && <Spinner />
      )}
    </Card>
  );
}
