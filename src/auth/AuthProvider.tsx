import {type QueryClient, useQuery, useQueryClient} from '@tanstack/react-query';
import {createContext, type ReactNode, useContext, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useLocation, useNavigate} from 'react-router';
import styled from 'styled-components';
import {getMe, logout} from '../api/auth';
import {ApiError} from '../api/client';
import type {User} from '../api/types';
import {Alert} from '../components/Alert';
import {Button} from '../components/Button';
import {Spinner} from '../components/Spinner';
import {
  errorMessages,
  type Message,
  messageText,
  SESSION_USER_MISMATCH,
} from '../utils/errorMessages';

type Auth = {
  user: User | null;
  // A message that outlives navigation: the other user's session (409), an expired one (401) or a failed logout.
  notice: Message | undefined;
  dismissNotice: () => void;
  signIn: (user: User) => void;
  logOut: () => void;
};

// The top bar's spacing: nothing else is on the page yet.
const StartError = styled.div`
  padding-top: 24px;
`;

const GUEST_PATHS = ['/login', '/register'];

const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth is used outside AuthProvider.');
  return auth;
}

// A 401 is the state "logged out", not an error.
async function fetchMe() {
  try {
    return await getMe();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

// Never queryClient.clear(): it drops queries without telling the mounted me query, which would keep the old user.
function setUser(queryClient: QueryClient, user: User | null) {
  queryClient.setQueryData(['me'], user);
  queryClient.removeQueries({queryKey: ['todos']});
}

export function AuthProvider({children}: {children: ReactNode}) {
  const {t} = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<Message>();
  // The notice belongs to the page it came with: a move between the Login and Register pages (a link, the browser's
  // Back) drops it, the navigation it came with (409 → /, 401 → /login) does not.
  const {pathname} = useLocation();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (GUEST_PATHS.includes(pathname) && GUEST_PATHS.includes(lastPath)) setNotice(undefined);
  }
  // A 401 of a request that ends while the user logs out is no expired session.
  const loggingOut = useRef(false);
  // Only the events below change me: a refetch on focus would send X-User-Id of whoever logged in in another tab.
  const me = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Any query or mutation: a 401 means the session is gone, a 409 that it belongs to another user now.
  useEffect(() => {
    const onError = (error: unknown) => {
      if (!(error instanceof ApiError)) return;
      if (error.problem?.type === SESSION_USER_MISMATCH) {
        setNotice({key: 'error.sessionUserMismatch'});
        // A failed refetch keeps the app with the last user: the error goes to the notice, not to the start screen,
        // and the todos stay (removed, a mounted page would load them again with the old user: 409, a loop).
        // Otherwise to the list: an open todo of the previous user would show the current user's todo under its key.
        void queryClient.refetchQueries({queryKey: ['me']}, {throwOnError: true}).then(
          () => {
            queryClient.removeQueries({queryKey: ['todos']});
            void navigate('/');
          },
          (refetchError: unknown) => setNotice(errorMessages(refetchError).message)
        );
      } else if (
        error.status === 401 &&
        error.path !== '/api/auth/login' &&
        // After a logout there is nothing to end, and a request still running at it ends with a 401 too.
        queryClient.getQueryData(['me'])
      ) {
        if (!loggingOut.current) setNotice({key: 'error.sessionExpired'});
        setUser(queryClient, null);
      }
    };
    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
    });
    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
    });

    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient, navigate]);

  if (me.isPending) return <Spinner />;
  // Only without a user loaded: a failed refetch after a 409 keeps the app (notice above).
  if (me.isError && me.data === undefined) {
    return (
      <StartError>
        <Alert
          action={
            <Button $variant="ghost" onClick={() => void me.refetch()}>
              {t('common.tryAgain')}
            </Button>
          }
        >
          {messageText(t, errorMessages(me.error).message!)}
        </Alert>
      </StartError>
    );
  }

  const auth: Auth = {
    user: me.data ?? null,
    notice,
    dismissNotice: () => setNotice(undefined),
    signIn: (user) => {
      setNotice(undefined);
      setUser(queryClient, user);
    },
    logOut: () => {
      setNotice(undefined);
      loggingOut.current = true;
      logout()
        .then(
          () => setUser(queryClient, null),
          (error: unknown) => setNotice(errorMessages(error).message)
        )
        .finally(() => {
          loggingOut.current = false;
        });
    },
  };

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

// The notice above a page, with a button that closes it.
export function Notice() {
  const {t} = useTranslation();
  const {notice, dismissNotice} = useAuth();
  if (!notice) return null;

  return (
    <Alert
      action={
        <Button $variant="ghost" onClick={dismissNotice}>
          {t('common.dismiss')}
        </Button>
      }
    >
      {messageText(t, notice)}
    </Alert>
  );
}
