import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const isFacility = (user) => ['hospital', 'rehab_centre'].includes(user?.account_type);
/** Which of the four experiences someone gets. */
export const portalOf = (user) => (isFacility(user) && user.role === 'recipient' ? 'facility' : user?.role);

const SIZES = ['standard', 'comfortable', 'large'];
const savedSize = () => { try { return localStorage.getItem('nb-text'); } catch { return null; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [chosenSize, setChosenSize] = useState(savedSize);

  useEffect(() => {
    api.get('/auth/me').then(setUser, console.error).finally(() => setReady(true));
  }, []);

  // Patients and caregivers start with larger text. Anyone can change it.
  const textSize = SIZES.includes(chosenSize) ? chosenSize : portalOf(user) === 'recipient' ? 'comfortable' : 'standard';
  useEffect(() => { document.documentElement.dataset.text = textSize; }, [textSize]);
  const setTextSize = (size) => {
    setChosenSize(size);
    try { localStorage.setItem('nb-text', size); } catch { /* private browsing */ }
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };
  return (
    <AuthContext.Provider value={{ user, ready, setUser, logout, textSize, setTextSize }}>{children}</AuthContext.Provider>
  );
}
