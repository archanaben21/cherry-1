
import React from 'react';
import ReactDOM from 'react-dom/client';
import AuthGate from './auth/AuthGate';
import './styles/cherry-themes.css';

import './styles/cherry-auth.css';
import './styles/cherry-design.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthGate />
  </React.StrictMode>
);
