'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const route = pathname + '?' + search;
  const previous = useRef(route);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'complete'>('idle');

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.download || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || !['http:', 'https:'].includes(url.protocol)) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setPhase('loading');
    };
    const onBack = () => setPhase('loading');
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onBack);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onBack);
    };
  }, []);

  useEffect(() => {
    if (previous.current !== route) {
      previous.current = route;
      setPhase('complete');
    }
  }, [route]);

  useEffect(() => {
    if (phase === 'idle') return;
    // Clear the indicator if navigation is cancelled or fails.
    const timer = window.setTimeout(() => setPhase('idle'), phase === 'complete' ? 250 : 15000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return phase === 'idle' ? null : <div aria-hidden="true" className={'navigation-progress ' + (phase === 'complete' ? 'navigation-progress-complete' : '')} />;
}
