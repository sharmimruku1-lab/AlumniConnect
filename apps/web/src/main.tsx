import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { queryClient } from './lib/queryClient';
import { SessionBoot } from './features/shell/SessionBoot';
import { PreviewBar } from './preview/PreviewBar';
import './index.css';

const basename = import.meta.env.BASE_URL.replace(/\/$/, '');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={basename || undefined}>
        <SessionBoot>
          {import.meta.env.VITE_PREVIEW === 'true' && <PreviewBar />}
          <App />
        </SessionBoot>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
