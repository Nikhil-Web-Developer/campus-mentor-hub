'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';

interface NotificationItem { id: string; type: string; session_id: string | null; title: string; body: string | null; created_at: string }
const SHOWN_KEY = 'shown-mentor-joined-notifications';

export function NotificationCenter() {
  const { isLoaded, isSignedIn } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<NotificationItem | null>(null);
  const [nativeEnabled, setNativeEnabled] = useState(false);
  const mainButton = useRef<HTMLButtonElement>(null);
  const shown = useRef(new Set<string>());

  useEffect(() => { try { shown.current = new Set(JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? '[]')); } catch { shown.current = new Set(); } }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store', credentials: 'same-origin' });
      if (!response.ok) return false;
      const data = await response.json() as { notifications?: NotificationItem[]; unreadCount?: number };
      const next = Array.isArray(data.notifications) ? data.notifications : [];
      setItems(next); setCount(typeof data.unreadCount === 'number' ? data.unreadCount : next.length);
      const currentSession = pathname.match(/^\/room\/([^/]+)/)?.[1];
      const newest = [...next].filter((item) => item.type === 'mentor_joined' && item.session_id && !shown.current.has(item.id) && item.session_id !== currentSession)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
      if (newest) {
        shown.current.add(newest.id);
        try { sessionStorage.setItem(SHOWN_KEY, JSON.stringify([...shown.current])); } catch { /* Storage can be unavailable. */ }
        setModal(newest);
        if (document.hidden && nativeEnabled && 'Notification' in window && Notification.permission === 'granted') {
          const notice = new Notification(newest.title, { body: newest.body ?? '', tag: newest.id });
          notice.onclick = () => { window.focus(); router.push(`/room/${newest.session_id}`); notice.close(); };
        }
      }
      return true;
    } catch { return false; /* Notifications are non-blocking. */ }
  }, [nativeEnabled, pathname, router]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let timer: number | undefined;
    let active = true;
    let delay = 15_000;
    const schedule = (wait: number) => {
      if (!active || document.hidden) return;
      timer = window.setTimeout(async () => {
        timer = undefined;
        if (!active || document.hidden) return;
        const succeeded = await fetchNotifications();
        delay = succeeded ? 15_000 : Math.min(delay * 2, 5 * 60_000);
        schedule(delay);
      }, wait);
    };
    const start = (immediate: boolean) => {
      if (!active || document.hidden || timer !== undefined) return;
      if (immediate) {
        void fetchNotifications().then((succeeded) => {
          delay = succeeded ? 15_000 : Math.min(delay * 2, 5 * 60_000);
          schedule(delay);
        });
      } else schedule(delay);
    };
    const stop = () => { if (timer !== undefined) window.clearTimeout(timer); timer = undefined; };
    const visibility = () => {
      if (document.hidden) stop();
      else { delay = 15_000; start(true); }
    };
    start(true);
    document.addEventListener('visibilitychange', visibility);
    return () => { active = false; stop(); document.removeEventListener('visibilitychange', visibility); };
  }, [fetchNotifications, isLoaded, isSignedIn]);

  useEffect(() => {
    if (!modal) return;
    mainButton.current?.focus();
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setModal(null); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [modal]);

  useEffect(() => {
    if (!isSignedIn) return;
    const originalTitle = document.title.replace(/^\(\d+\)\s+/, '');
    const update = () => { document.title = document.hidden && count > 0 ? `(${count}) ${originalTitle}` : originalTitle; };
    update(); document.addEventListener('visibilitychange', update);
    return () => { document.removeEventListener('visibilitychange', update); document.title = originalTitle; };
  }, [count, isSignedIn]);

  if (!isLoaded || !isSignedIn) return null;
  async function markRead(ids: string[], sessionId?: string) {
    await fetch('/api/notifications/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ ids, ...(sessionId ? { sessionId } : {}) }) });
    await fetchNotifications();
  }
  async function enableAlerts() { if ('Notification' in window) setNativeEnabled(await Notification.requestPermission() === 'granted'); }
  const join = async (item: NotificationItem) => { if (item.session_id) await markRead([item.id], item.session_id); setModal(null); if (item.session_id) router.push(`/room/${item.session_id}`); };

  return <>
    <div className="relative flex items-center gap-1">
      {typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted' && <button type="button" onClick={() => void enableAlerts()} className="hidden text-xs text-muted-foreground hover:text-foreground sm:inline">Enable alerts</button>}
      <button type="button" aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="relative flex h-9 w-9 items-center justify-center rounded-lg text-foreground hover:bg-muted">
        <Bell className="h-5 w-5" />{count > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-5 text-primary-foreground">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && <div className="absolute right-0 top-11 z-[60] w-80 rounded-xl border border-border bg-white p-2 shadow-xl" role="region" aria-label="Recent notifications">
        <p className="px-3 py-2 text-sm font-semibold">Notifications</p>
        {items.length === 0 ? <p className="px-3 py-4 text-sm text-muted-foreground">You’re all caught up.</p> : items.map((item) => <div key={item.id} className="rounded-lg px-3 py-2 hover:bg-muted"><p className="text-sm font-medium">{item.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>{item.session_id && <Link className="mt-2 inline-block text-xs font-semibold text-primary" href={`/room/${item.session_id}`} onClick={() => void markRead([item.id], item.session_id ?? undefined)}>Open session</Link>}</div>)}
      </div>}
    </div>
    {modal && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="mentor-joined-title" aria-describedby="mentor-joined-body" className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
        <h2 id="mentor-joined-title" className="font-display text-xl font-semibold">Your mentor has joined</h2><p id="mentor-joined-body" className="mt-2 text-sm text-muted-foreground">Your session has started. You can join now.</p>
        <div className="mt-6 flex justify-end gap-2"><Button variant="outline" onClick={() => setModal(null)}>Later</Button><Button ref={mainButton} onClick={() => void join(modal)}>Join now</Button></div>
      </section>
    </div>}
  </>;
}
