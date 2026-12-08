import {Outlet} from 'react-router';
import {Notice, useAuth} from '../auth/AuthProvider';
import {TopBar} from '../components/TopBar';

// The pages of a logged-in user: the top bar, a message that outlived navigation, the page.
export function AppLayout() {
  const {user} = useAuth();

  return (
    <>
      <TopBar username={user!.username} />
      <Notice />
      <main>
        <Outlet />
      </main>
    </>
  );
}
