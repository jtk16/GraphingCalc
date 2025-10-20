import React from 'react';
import ReactDOM from 'react-dom/client';
import './style.css';
import 'katex/dist/katex.min.css';
import { App } from './ui/App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
