import {BrowserRouter, Navigate, Route, Routes} from 'react-router';
import styled from 'styled-components';
import {AuthProvider} from './auth/AuthProvider';
import {GuestOnly, UserOnly} from './auth/routes';
import {AppLayout} from './pages/AppLayout';
import {LoginPage, RegisterPage} from './pages/AuthPage';
import {TodoDetailPage} from './pages/TodoDetailPage';
import {TodoFormPage} from './pages/TodoFormPage';
import {TodoListPage} from './pages/TodoListPage';

const Wrap = styled.div`
  max-width: 760px;
  margin: 0 auto;
  padding: 0 16px 48px;
`;

function App() {
  // Each page sets its own <title> (React 19 hoists it); lang, the description and the default title are in index.html.
  return (
    <BrowserRouter>
      <Wrap>
        <AuthProvider>
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<UserOnly />}>
              <Route element={<AppLayout />}>
                <Route index element={<TodoListPage />} />
                {/* A static segment ranks above :key, so /todos/new is no todo key. */}
                <Route path="/todos/new" element={<TodoFormPage />} />
                <Route path="/todos/:key" element={<TodoDetailPage />} />
                <Route path="/todos/:key/edit" element={<TodoFormPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </Wrap>
    </BrowserRouter>
  );
}

export default App;
