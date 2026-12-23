import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { store } from '@/store';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import { AuthInitializer } from '@/components/auth/AuthInitializer';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <ConfirmProvider>
          <AuthInitializer>
            <App />
          </AuthInitializer>
        </ConfirmProvider>
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          pauseOnHover
          theme="light"
        />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
