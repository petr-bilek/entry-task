import {Navigate, Outlet} from 'react-router';
import {useAuth} from './AuthProvider';

// Routes for a logged-in user; a visitor goes to /login.
export const UserOnly = () => (useAuth().user ? <Outlet /> : <Navigate to="/login" replace />);

// Routes for a visitor (login, register); a logged-in user goes to the list.
export const GuestOnly = () => (useAuth().user ? <Navigate to="/" replace /> : <Outlet />);
