import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, Bell, BookOpen, Boxes, Building2, ClipboardCheck, ClipboardList, Gift, HandHeart, HeartHandshake, History, House, LogOut, Menu,
  MessageCircle, PackageSearch, Route as RouteIcon, Settings, Truck, UserCheck, Users, Volume2, VolumeX, X,
} from 'lucide-react';
import { api } from '@/api/client';
import { portalOf, useAuth } from '@/lib/AuthContext';
import { useAction } from '@/lib/hooks';
import Logo, { LogoMark } from './Logo';
import ConfirmEmailBar from './ConfirmEmailBar';

// The first three also sit in the bar at the bottom of a phone screen, with Messages and More.
const NAV = {
  donor: [
    ['/', 'Overview', House], ['/donate', 'Donate equipment', Gift, 'Donate'], ['/donations', 'My donations', HandHeart, 'Donations'],
    ['/patients', 'Patient requests', Users], ['/hospitals', 'Hospitals', Building2], ['/history', 'Donation history', History],
    ['/messages', 'Messages', MessageCircle], ['/settings', 'Profile and settings', Settings],
  ],
  recipient: [
    ['/', 'My dashboard', House, 'Home'], ['/request', 'Request equipment', ClipboardList, 'Request'], ['/track', 'Track donations', RouteIcon, 'Track'],
    ['/requests', 'My requests', ClipboardList], ['/available', 'Available equipment', PackageSearch], ['/resources', 'Rehabilitation resources', BookOpen],
    ['/messages', 'Messages', MessageCircle], ['/caregivers', 'Caregiver access', HeartHandshake], ['/settings', 'Profile', Settings],
  ],
  facility: [
    ['/', 'Overview', House], ['/request', 'Request equipment', ClipboardList, 'Request'], ['/incoming', 'Incoming donations', Truck, 'Incoming'],
    ['/requests', 'Our requests', ClipboardList], ['/available', 'Available equipment', PackageSearch], ['/inventory', 'Inventory', Boxes], ['/history', 'Donation history', History],
    ['/messages', 'Messages', MessageCircle], ['/facility', 'Facility and documents', Building2], ['/settings', 'Profile and settings', Settings],
  ],
  admin: [
    ['/', 'Overview', House], ['/admin/requests', 'Requests', ClipboardList], ['/admin/matches', 'Matches and deliveries', Truck, 'Matches'],
    ['/admin/equipment', 'Donated equipment', Gift], ['/admin/accounts', 'Accounts', UserCheck], ['/admin/disputes', 'Problems', AlertTriangle],
    ['/messages', 'Messages', MessageCircle], ['/admin/partners', 'Hospital agreements', Building2], ['/admin/transport', 'Transport partners', RouteIcon],
    ['/admin/team', 'Team', Users], ['/admin/catalogue', 'Catalogue', Boxes], ['/admin/launch', 'Launch checklist', ClipboardCheck], ['/admin/activity', 'Activity log', Activity], ['/settings', 'Settings', Settings],
  ],
};

function Listen({ mainRef }) {
  const [speaking, setSpeaking] = useState(false);
  const { pathname } = useLocation();
  const supported = 'speechSynthesis' in window;
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);
  useEffect(() => { if (supported) window.speechSynthesis.cancel(); setSpeaking(false); }, [pathname, supported]);
  if (!supported) return null;
  const toggle = () => {
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const words = new SpeechSynthesisUtterance(mainRef.current.innerText);
    words.lang = 'en-GB';
    words.rate = 0.9;
    words.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(words);
    return setSpeaking(true);
  };
  const Icon = speaking ? VolumeX : Volume2;
  return <button type="button" onClick={toggle} aria-pressed={speaking} className="flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-teal hover:bg-teal-soft"><Icon className="h-5 w-5" aria-hidden />{speaking ? 'Stop' : 'Listen'}</button>;
}

export default function Shell() {
  const { user, logout } = useAuth();
  const { run } = useAction();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const mainRef = useRef(null);
  const portal = portalOf(user);
  const links = NAV[portal];

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    let active = true;
    const check = () => !document.hidden && api.get('/notifications').then((n) => active && setUnread(pathname === '/notifications' ? 0 : n.unread), () => {});
    check();
    const timer = setInterval(check, 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [pathname, user.id]);

  const signOut = async () => { if (await run('out', logout)) navigate('/'); };
  const isOn = (to) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
  const item = ([to, label, Icon]) => (
    <li key={to}>
      <Link to={to} aria-current={isOn(to) ? 'page' : undefined}
        className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-2 font-semibold ${isOn(to) ? 'bg-white text-navy' : 'text-white/85 hover:bg-navy-light hover:text-white'}`}>
        <Icon className={`h-5.5 w-5.5 shrink-0 ${isOn(to) ? 'text-teal' : 'text-aqua'}`} aria-hidden />{label}
      </Link>
    </li>
  );
  const bottom = [...links.slice(0, 3), links.find((l) => l[0] === '/messages')];

  return (
    <div className="min-h-dvh bg-surface lg:pl-72">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-white focus:p-4">Skip to content</a>
      <aside id="menu" className={`fixed top-[var(--bar,0px)] bottom-0 left-0 z-40 w-full max-w-sm flex-col overflow-y-auto bg-navy p-4 lg:flex lg:w-72 ${open ? 'flex' : 'hidden'}`}>
        <div className="mb-5 flex items-center justify-between px-2 pt-2">
          <Link to="/" aria-label="NeuroBridge home"><Logo onDark /></Link>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-xl p-3 text-white lg:hidden"><X /></button>
        </div>
        <nav aria-label="Main"><ul className="flex flex-col gap-1">{links.map(item)}</ul></nav>
        <div className="mt-auto pt-6">
          <p className="px-3.5 text-white">{user.full_name}</p>
          <p className="px-3.5 text-sm text-white/75">{user.facility_name || user.org_name || { donor: 'Donor', recipient: 'Recipient', admin: 'Administrator' }[user.role]}</p>
          <button type="button" onClick={signOut} className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 font-semibold text-white/85 hover:bg-navy-light"><LogOut className="h-5.5 w-5.5 text-aqua" aria-hidden />Log out</button>
        </div>
      </aside>
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-navy/50 lg:hidden" onClick={() => setOpen(false)} />}

      <header className="sticky top-[var(--bar,0px)] z-20 flex min-h-16 items-center gap-1 border-b border-line bg-white px-4 lg:px-8">
        <Link to="/" className="lg:hidden" aria-label="NeuroBridge home">{portal === 'recipient' ? <><span className="sm:hidden"><LogoMark /></span><span className="hidden sm:block"><Logo /></span></> : <Logo />}</Link>
        <div className="ml-auto flex items-center gap-1">
          {portal === 'recipient' && <Listen mainRef={mainRef} />}
          <Link to="/notifications" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} className="relative rounded-xl p-3 hover:bg-surface">
            <Bell className="h-6 w-6" aria-hidden />
            {unread > 0 && <span className="absolute top-1 right-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
          </Link>
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="px-4 pt-7 pb-32 outline-none sm:px-6 lg:px-8 lg:pt-10 lg:pb-16">{!user.email_verified && <ConfirmEmailBar />}<Outlet /></main>

      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {bottom.map(([to, label, Icon, short]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-semibold ${isActive ? 'text-teal' : 'text-ink-soft'}`}>
            <Icon className="h-6 w-6" aria-hidden />{short || label}
          </NavLink>
        ))}
        <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(true)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-semibold text-ink-soft"><Menu className="h-6 w-6" aria-hidden />More</button>
      </nav>
    </div>
  );
}
