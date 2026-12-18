import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';

export default function NotificationBell({ userId, onOpenNotification }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const load = async () => {
    const { data } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20);
    if (data) setItems(data);
  };
  useEffect(() => {
    load();
    const channel = supabase.channel(`notifications-${userId}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, load).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);
  const unread = items.filter(item => !item.read_at).length;
  const markRead = async (item) => {
    if (!item.read_at) await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', item.id);
    await load();
    setOpen(false);
    onOpenNotification?.(item);
  };
  const markAllRead = async () => {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', userId).is('read_at', null);
    load();
  };
  return <>
    <button className="btn btn-secondary btn-sm notification-trigger" aria-label={`${unread} notifications`} aria-expanded={open} onClick={() => setOpen(!open)}>🔔{unread > 0 && <sup>{unread}</sup>}</button>
    {open && createPortal(<div className="notification-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="glass notification-panel" role="dialog" aria-modal="true" aria-labelledby="notification-title">
        <header className="notification-header"><div><h2 id="notification-title">Notifications</h2><p>{unread ? `${unread} unread` : 'You’re all caught up'}</p></div><button className="btn btn-secondary btn-sm" onClick={() => setOpen(false)} aria-label="Close notifications">✕</button></header>
        {unread > 0 && <button className="notification-mark-all" onClick={markAllRead}>Mark all as read</button>}
        <div className="notification-list">{items.length === 0 ? <p className="notification-empty">No activity yet. New claims and chat messages will show here.</p> : items.map(item => <button key={item.id} className={`notification-item ${item.read_at ? '' : 'unread'}`} onClick={() => markRead(item)}><span className="notification-icon">{item.kind === 'message' ? '💬' : '📦'}</span><span><strong>{item.kind === 'message' ? 'New message' : 'New claim'}</strong><span>{item.message}</span><small>{new Date(item.created_at).toLocaleString()}</small></span>{!item.read_at && <i aria-label="Unread" />}</button>)}</div>
      </section>
    </div>, document.body)}
  </>;
}
