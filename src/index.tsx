import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import GlobalStyles from './GlobalStyles';
import './i18n/i18n';

// No retries: a 401 or 404 is an answer, not a transient failure; the error message offers "Try again".
const queryClient = new QueryClient({
  defaultOptions: {queries: {retry: false}},
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <GlobalStyles />
    </QueryClientProvider>
  </StrictMode>
);
