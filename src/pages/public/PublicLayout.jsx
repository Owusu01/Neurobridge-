import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Logo from '@/components/Logo';
import { ButtonLink } from '@/components/ui/button';

export default function PublicLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const landing = pathname === '/';
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4">Skip to content</a>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:px-8">
          <Link to="/" aria-label="NeuroBridge home"><Logo /></Link>
          <nav aria-label="Main" className="ml-8 hidden gap-1 md:flex">
            {[['/hospitals', 'Hospitals'], ['/resources', 'Resources'], ['/about', 'Safety and privacy']].map(([to, label]) => (
              <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined} className="flex min-h-11 items-center rounded-xl px-3 font-semibold text-ink-soft hover:text-ink aria-[current]:text-teal">{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex gap-1">
            <ButtonLink to="/login" variant="quiet" size="sm">Log in</ButtonLink>
            <ButtonLink to="/signup" size="sm" className="max-sm:hidden">Sign up</ButtonLink>
          </div>
        </div>
      </header>
      <main id="main" className={`flex-1 ${landing ? '' : 'px-4 py-10 sm:px-8'}`}><Outlet /></main>
      <footer className="bg-navy text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr]">
          <div>
            <Logo onDark />
            <p className="mt-4 max-w-lg text-white/85">NeuroBridge helps equipment reach people. It does not give medical advice. Always ask a doctor or therapist which equipment is right.</p>
            <p className="mt-3 max-w-lg font-semibold">Signs of a stroke? Call 112 now.</p>
          </div>
          <ul className="grid grid-cols-2 content-start gap-x-6">
            {[['/signup?role=donor', 'Donate equipment'], ['/signup?role=recipient', 'Request equipment'], ['/hospitals', 'Hospitals'], ['/resources', 'Resources'], ['/about', 'Safety and privacy'], ['/credits', 'Photo credits']].map(([to, label]) => (
              <li key={label}><Link to={to} className="flex min-h-11 items-center text-white/90 underline-offset-4 hover:underline">{label}</Link></li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
