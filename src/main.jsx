import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './index.css';
import App from './App';
import { AuthProvider } from '@/lib/AuthContext';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/use-toast';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
      <ConfirmDialog />
      <Toaster />
    </AuthProvider>
  </BrowserRouter>
);
