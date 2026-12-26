// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { API_BASE_URL } from './config/env';
import { startSalesSync } from './data/salesSync';

if (import.meta.env.VITE_SYNC_SALES === 'true') {
  startSalesSync(API_BASE_URL);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

