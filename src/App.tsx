import {Helmet} from 'react-helmet-async';
import {useTranslation} from 'react-i18next';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router';
import styled from 'styled-components';
import {AuthProvider} from './auth/AuthProvider';
import {GuestOnly, UserOnly} from './auth/routes';
import {AppLayout} from './pages/AppLayout';
import {LoginPage, RegisterPage} from './pages/AuthPage';

const Wrap = styled.div`
  max-width: 760px;
  margin: 0 auto;
  padding: 0 16px 48px;
`;

function App() {
  const {i18n, t} = useTranslation();

  return (
    <>
      <Helmet
        titleTemplate={`%s - ${t('app.title')}`}
        defaultTitle={t('app.title')}
        htmlAttributes={{lang: i18n.language}}
      >
        <meta name="description" content={t('app.description')} />
      </Helmet>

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
                  {/* The todo list comes with B3. */}
                  <Route index element={null} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </Wrap>
      </BrowserRouter>
    </>
  );
}

export default App;
