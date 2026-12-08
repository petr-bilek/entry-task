import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link, matchPath, useNavigate, useParams} from 'react-router';
import styled from 'styled-components';
import {ApiError} from '../api/client';
import {deleteTodo, getTodo, setTodoDone} from '../api/todos';
import type {Todo} from '../api/types';
import backIcon from '../assets/icons/icon-backwards.svg';
import forwardIcon from '../assets/icons/icon-forward.svg';
import {useAuth} from '../auth/AuthProvider';
import {Alert} from '../components/Alert';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {CheckMark} from '../components/Checkbox';
import {Icon} from '../components/Icon';
import {Spinner} from '../components/Spinner';
import {colors, fontSizes, fontWeights, monoFontFamily} from '../theme/tokens';
import {errorMessages, isSessionError, type Message, messageText} from '../utils/errorMessages';

const Head = styled.div`
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 24px;
`;

const Back = styled(Link)`
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: ${colors.fill.gray};
  color: ${colors.text.primary};

  &:hover {
    background: ${colors.fill.grayHover};
  }
`;

const Title = styled.h1`
  min-width: 0;
  font-size: ${fontSizes.heading[3]};
  font-weight: ${fontWeights.heading[1]};
  overflow-wrap: anywhere;
`;

const Key = styled.span`
  margin-left: 8px;
  color: ${colors.text.tertiary};
  font-family: ${monoFontFamily};
  font-size: ${fontSizes.text.xxsmall};
`;

// The whole description with its line breaks.
const Description = styled.p<{$empty: boolean}>`
  margin-bottom: 24px;
  color: ${({$empty}) => ($empty ? colors.text.tertiary : colors.text.primary)};
  font-size: ${fontSizes.text.small};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-top: 8px;

  @media (max-width: 480px) {
    & > ${Button} {
      width: 100%;
    }
  }
`;

const Toggle = styled.button`
  display: inline-flex;
  gap: 8px;
  align-items: center;
  padding: 0 8px;
  border: 0;
  background: none;
  color: ${colors.text.primary};
  font: inherit;
  font-size: ${fontSizes.text.small};
  font-weight: ${fontWeights.text.alternative};
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const todoPath = (key: string) => `/todos/${encodeURIComponent(key)}`;

export function Header({title, todoKey}: {title: string; todoKey?: string}) {
  const {t} = useTranslation();

  return (
    <Head>
      <Back to="/" aria-label={t('todoDetail.back')}>
        <Icon $src={backIcon} />
      </Back>
      <Title>{title}</Title>
      {todoKey && <Key>{todoKey}</Key>}
    </Head>
  );
}

export function TodoDetailPage() {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuth().user!;
  const key = useParams().key!;
  const [actionError, setActionError] = useState<Message>();
  const todo = useQuery({queryKey: ['todos', key], queryFn: () => getTodo(user.id, key)});
  const notFound = todo.error instanceof ApiError && todo.error.status === 404;

  const onMutate = () => setActionError(undefined);
  const onError = (error: Error) => {
    if (isSessionError(error)) return;
    setActionError(errorMessages(error).message);
    // The todo may be out of date (changed or deleted meanwhile): reload it and the list under the message.
    return queryClient.invalidateQueries({queryKey: ['todos']});
  };
  const toggle = useMutation({
    mutationFn: ({done}: Todo) => setTodoDone(user.id, key, !done),
    onMutate,
    // Awaited: the toggle stays blocked until the fresh todo is in; the list is refreshed too.
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['todos']}),
    onError,
  });
  const remove = useMutation({
    // The key as a variable: the callbacks below are those of the latest render, maybe of another todo by then.
    mutationFn: (deleted: string) => deleteTodo(user.id, deleted),
    onMutate,
    // The list loses the todo at once, so it does not show it until the refresh is in.
    // Still on this detail (the URL, not this render's key: the callbacks may be those of a page the user left): to the
    // list in its place (Back must not lead to the deleted todo), and the detail's query goes with the page (effect
    // below). Removed while the page is still rendered, it would be built anew and fetched (404, "Task not found").
    // The user left meanwhile: nothing renders it, it goes now.
    onSuccess: (_, deleted) => {
      queryClient.setQueryData<Todo[]>(['todos'], (todos) =>
        todos?.filter((other) => other.key !== deleted)
      );
      if (matchPath(todoPath(deleted), window.location.pathname)) {
        deletedKeys.current.add(deleted);
        void navigate('/', {replace: true});
      } else queryClient.removeQueries({queryKey: ['todos', deleted]});
      return queryClient.invalidateQueries({queryKey: ['todos'], exact: true});
    },
    onError,
  });
  const busy = toggle.isPending || remove.isPending;
  // On unmount, not on the mutation's success: the navigation above unmounts the page before the mutation succeeds.
  const deletedKeys = useRef(new Set<string>());
  useEffect(() => {
    const keys = deletedKeys.current;
    return () =>
      keys.forEach((deleted) => queryClient.removeQueries({queryKey: ['todos', deleted]}));
  }, [queryClient]);

  const documentTitle = (
    <title>
      {t('todoDetail.documentTitle', {
        title: notFound ? t('todoDetail.notFound') : (todo.data?.title ?? key),
      })}
    </title>
  );

  if (notFound) {
    return (
      <Card>
        {documentTitle}
        <Header title={t('todoDetail.notFound')} />
      </Card>
    );
  }

  // A failed load or reload (after an action) offers "Try again", above the todo when there is one, as on the list.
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

  if (!todo.data) {
    return (
      <Card>
        {documentTitle}
        {loadError}
        {todo.isFetching && <Spinner />}
      </Card>
    );
  }

  const {key: todoKey, title, description, done} = todo.data;

  return (
    <Card>
      {documentTitle}
      {loadError}
      {actionError && <Alert>{messageText(t, actionError)}</Alert>}
      <Header title={title} todoKey={todoKey} />
      <Description $empty={!description}>
        {description || t('todoDetail.noDescription')}
      </Description>
      <Actions>
        <Button as={Link} to={`/todos/${key}/edit`}>
          {t('todoDetail.edit')}
          <Icon $src={forwardIcon} />
        </Button>
        <Toggle type="button" disabled={busy} onClick={() => toggle.mutate(todo.data)}>
          <CheckMark $checked={done} aria-hidden />
          {t(done ? 'todoDetail.markIncomplete' : 'todoDetail.markCompleted')}
        </Toggle>
        <Button $variant="danger" disabled={busy} onClick={() => remove.mutate(key)}>
          {t('todoDetail.delete')}
        </Button>
      </Actions>
    </Card>
  );
}
