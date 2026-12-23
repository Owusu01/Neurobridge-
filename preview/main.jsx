import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '../src/index.css';
import App from '../src/App';
import { AuthProvider } from '@/lib/AuthContext';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/use-toast';
import { signInAs } from './client';
import { Choose, PEOPLE } from './people';

// On its own site the back button and links work. Inside another page they cannot, so routes stay in memory.
const Router = window.top === window ? HashRouter : MemoryRouter;
const BAR = 52;
document.documentElement.style.setProperty('--bar', `${BAR}px`);
function Preview() {
  const [view, setView] = useState({ id: '', visit: 0 });
  const choose = (id) => { signInAs(id || null); if (Router === HashRouter) window.location.hash = '#/'; setView((v) => ({ id, visit: v.visit + 1 })); };
  return (
    <Choose value={choose}>
      <div className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-3 bg-amber-soft px-4 text-amber-ink" style={{ height: BAR, fontSize: 15 }}>
        <label htmlFor="who" className="font-semibold whitespace-nowrap">Demo<span className="hidden md:inline">, with sample people. Nothing you type is sent or saved</span>. View as</label>
        <select id="who" value={view.id} onChange={(e) => choose(e.target.value)} className="rounded-lg border border-amber-ink bg-white px-3 font-semibold text-ink" style={{ height: 40 }}>
          {PEOPLE.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div style={{ paddingTop: BAR }}>
        <Router key={view.visit}><AuthProvider><App /></AuthProvider></Router>
      </div>
      <ConfirmDialog />
      <Toaster />
    </Choose>
  );
}
createRoot(document.getElementById('root')).render(<Preview />);
