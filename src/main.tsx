import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '@/App';
import '@/index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root was not found in index.html');

// Providers (preferences → workspaces → toast → router) live in <App />.
ReactDOM.createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);