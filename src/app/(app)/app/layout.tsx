import { redirect } from 'next/navigation';

import { LogoutButton } from '@/components/auth/logout-button';
import { getSessionUser } from '@/lib/auth/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <span className="text-sm font-semibold text-teal-900">SciWrite</span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-stone-700">{user.name}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
