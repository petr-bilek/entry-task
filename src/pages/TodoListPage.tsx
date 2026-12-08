import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {type MouseEvent, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link, useNavigate} from 'react-router';
import styled from 'styled-components';
import {ApiError} from '../api/client';
import {deleteTodo, listTodos, setTodoDone} from '../api/todos';
import type {Todo} from '../api/types';
import flower from '../assets/flower.svg';
import addIcon from '../assets/icons/icon-add.svg';
import moreIcon from '../assets/icons/icon-more.svg';
import {useAuth} from '../auth/AuthProvider';
import {Alert} from '../components/Alert';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Checkbox} from '../components/Checkbox';
import {Icon} from '../components/Icon';
import {Menu} from '../components/Menu';
import {Spinner} from '../components/Spinner';
import {colors, fontSizes, fontWeights, monoFontFamily, radii} from '../theme/tokens';
import {formatDate} from '../utils/date';
import {
  errorMessages,
  type Message,
  messageText,
  SESSION_USER_MISMATCH,
} from '../utils/errorMessages';
import {splitTodos} from '../utils/sections';

const Head = styled.div`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
`;

const Title = styled.h1`
  min-width: 0;
  font-size: ${fontSizes.heading[3]};
  font-weight: ${fontWeights.heading[1]};
  overflow-wrap: anywhere;
`;

const Today = styled.p`
  color: ${colors.text.tertiary};
  font-size: ${fontSizes.text.small};
`;

const AddButton = styled(Button)`
  flex: none;
`;

const Section = styled.section`
  margin-top: 24px;
`;

const SectionTitle = styled.h2`
  padding-bottom: 8px;
  border-bottom: 1px solid ${colors.fill.grayHover};
  font-size: ${fontSizes.text.small};
  font-weight: ${fontWeights.heading[2]};
`;

const Item = styled.li`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 0;
  cursor: pointer;
`;

const Body = styled.div`
  flex: 1;
  min-width: 0;
`;

const ItemTitle = styled.div<{$done: boolean}>`
  color: ${({$done}) => ($done ? colors.text.tertiary : colors.text.primary)};
  font-size: ${fontSizes.text.small};
  font-weight: ${fontWeights.text.alternative};
  overflow-wrap: anywhere;

  a {
    color: inherit;
  }
`;

const Key = styled.span`
  margin-left: 8px;
  color: ${colors.text.tertiary};
  font-family: ${monoFontFamily};
  font-size: ${fontSizes.text.xxsmall};
  font-weight: ${fontWeights.text.base};
`;

// At most two lines; the whole description is on the detail page.
const Description = styled.p`
  display: -webkit-box;
  overflow: hidden;
  margin-top: 2px;
  color: ${colors.text.tertiary};
  font-size: ${fontSizes.text.xsmall};
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
`;

const More = styled.span`
  display: flex;
  padding: 2px 8px;
  border-radius: ${radii.control};
  color: ${colors.text.secondary};

  button:hover:enabled > & {
    background: ${colors.fill.gray};
  }
`;

const Actions = styled.div`
  flex: none;
`;

const Empty = styled.div`
  padding: 8px 0 16px;
  text-align: center;

  img {
    width: 150px;
  }

  strong {
    display: block;
    margin-top: 8px;
    font-size: ${fontSizes.text.small};
    font-weight: ${fontWeights.heading[1]};
  }

  span {
    color: ${colors.text.secondary};
    font-size: ${fontSizes.text.xsmall};
  }
`;

type ItemProps = {todo: Todo; userId: string; onError: (message: Message | undefined) => void};

// Each item has its own mutation, so only the item with an action in progress is blocked.
function TodoItem({todo, userId, onError}: ItemProps) {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {mutate, isPending} = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onMutate: () => onError(undefined),
    // Awaited: the item stays blocked until the fresh list is in.
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['todos']}),
    onError: (error) => {
      // A 401 and another user's session are AuthProvider's: it logs out or reloads the user and the list.
      const session =
        error instanceof ApiError &&
        (error.status === 401 || error.problem?.type === SESSION_USER_MISMATCH);
      if (session) return;
      onError(errorMessages(error).message);
      // The list may be out of date (a todo deleted meanwhile answers 404): reload it under the message.
      return queryClient.invalidateQueries({queryKey: ['todos']});
    },
  });
  const toggle = () => mutate(() => setTodoDone(userId, todo.key, !todo.done));

  // A click anywhere on the item opens the detail, except on its controls (the title link opens it itself).
  const open = (event: MouseEvent) => {
    if (!(event.target as Element).closest('a, button')) void navigate(`/todos/${todo.key}`);
  };

  return (
    <Item onClick={open}>
      <Checkbox checked={todo.done} label={todo.title} disabled={isPending} onChange={toggle} />
      <Body>
        <ItemTitle $done={todo.done}>
          <Link to={`/todos/${todo.key}`}>{todo.title}</Link>
          <Key>{todo.key}</Key>
        </ItemTitle>
        {todo.description && <Description>{todo.description}</Description>}
      </Body>
      {/* A click anywhere in the open menu, its padding too, is the menu's: it must not open the detail. */}
      <Actions onClick={(event) => event.stopPropagation()}>
        <Menu
          label={t('todoList.more')}
          disabled={isPending}
          trigger={
            <More>
              <Icon $src={moreIcon} />
            </More>
          }
          items={[
            {
              label: t(todo.done ? 'todoList.markIncomplete' : 'todoList.complete'),
              onSelect: toggle,
            },
            {label: t('todoList.edit'), onSelect: () => void navigate(`/todos/${todo.key}/edit`)},
            {
              label: t('todoList.delete'),
              onSelect: () => mutate(() => deleteTodo(userId, todo.key)),
              danger: true,
            },
          ]}
        />
      </Actions>
    </Item>
  );
}

function TodoSection({
  title,
  todos,
  ...rest
}: {title: string; todos: Todo[]} & Omit<ItemProps, 'todo'>) {
  return (
    <Section>
      <SectionTitle>{title}</SectionTitle>
      <ul>
        {todos.map((todo) => (
          <TodoItem key={todo.key} todo={todo} {...rest} />
        ))}
      </ul>
    </Section>
  );
}

export function TodoListPage() {
  const {t} = useTranslation();
  const user = useAuth().user!;
  const [actionError, setActionError] = useState<Message>();
  // Only in the cache: a change of user removes ['todos'] (AuthProvider), so nothing of the previous user stays.
  const todos = useQuery({queryKey: ['todos'], queryFn: () => listTodos(user.id)});
  const sections = todos.data && splitTodos(todos.data);
  const itemProps = {userId: user.id, onError: setActionError};

  return (
    <Card>
      <title>{t('todoList.documentTitle')}</title>
      <Head>
        <div>
          <Title>{t('todoList.hello', {username: user.username})}</Title>
          <Today>{formatDate(new Date())}</Today>
        </div>
        <AddButton as={Link} to="/todos/new">
          {t('todoList.add')}
          <Icon $src={addIcon} />
        </AddButton>
      </Head>
      {todos.isError && !todos.isFetching && (
        <Alert
          action={
            <Button $variant="ghost" onClick={() => void todos.refetch()}>
              {t('common.tryAgain')}
            </Button>
          }
        >
          {messageText(t, errorMessages(todos.error).message!)}
        </Alert>
      )}
      {actionError && <Alert>{messageText(t, actionError)}</Alert>}
      {sections ? (
        <>
          {sections.todo.length ? (
            <TodoSection title={t('todoList.todo')} todos={sections.todo} {...itemProps} />
          ) : (
            <Empty>
              <img src={flower} alt="" />
              <strong>{t('todoList.emptyTitle')}</strong>
              <span>{t('todoList.emptyText')}</span>
            </Empty>
          )}
          {sections.completed.length > 0 && (
            <TodoSection
              title={t('todoList.completed')}
              todos={sections.completed}
              {...itemProps}
            />
          )}
        </>
      ) : (
        todos.isFetching && <Spinner />
      )}
    </Card>
  );
}
