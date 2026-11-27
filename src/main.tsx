import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Host } from './Host';
import './styles.css';
import './web.css';

createRoot(document.getElementById('root')!).render(<StrictMode><Host /></StrictMode>);
