import {useTranslation} from 'react-i18next';
import {Outlet} from 'react-router';
import {useAuth} from '../auth/AuthProvider';
import {Alert} from '../components/Alert';
import {TopBar} from '../components/TopBar';
import {messageText} from '../utils/errorMessages';

// The pages of a logged-in user: the top bar, a message that outlived navigation, the page.
export function AppLayout() {
  const {t} = useTranslation();
  const {user, notice} = useAuth();

  return (
    <>
      <TopBar username={user!.username} />
      {notice && <Alert>{messageText(t, notice)}</Alert>}
      <main>
        <Outlet />
      </main>
    </>
  );
}
