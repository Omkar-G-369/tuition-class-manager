import { requireUser } from '@/lib/auth/auth';
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister';
import type { ReactNode } from 'react';

// Second lock on everything under /app. The proxy already checked the token; this asks Supabase
// directly (getUser), so a user who signed out elsewhere or was removed is stopped here.
export default async function AppLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return <><ServiceWorkerRegister />{children}</>;
}
