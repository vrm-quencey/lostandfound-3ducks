import { useEffect, useState } from 'react';
import { listItems, deleteItem } from '../services/rest';
import { getStats } from '../services/rpc';
import { friendly } from '../lib/errors';

export default function Dashboard({ session, onNavigate }) {
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchData = () => {
    setLoading(true);
    Promise.all([getStats(), listItems()])
      .then(([s, allItems]) => { setStats(s); setItems(allItems); })
      .catch((err) => setFeedbackMessage(friendly(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleDelete = async (id) => {
    try { await deleteItem(id); setDeleteTarget(null); fetchData(); setFeedbackMessage('Item deleted successfully.'); }
    catch (err) { setDeleteTarget(null); setFeedbackMessage(friendly(err)); }
  };

  return (
    <section>
      {feedbackMessage && (
        <div className="feedback-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFeedbackMessage(''); }}>
          <div className="glass feedback-card" role="alertdialog" aria-modal="true">
            <div className="feedback-check" aria-hidden="true">✓</div>
            <h3>Done</h3>
            <p>{feedbackMessage}</p>
            <button className="btn btn-primary" onClick={() => setFeedbackMessage('')}>OK</button>
          </div>
        </div>
      )}
      {deleteTarget && (
        <div className="feedback-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <div className="glass feedback-card" role="alertdialog" aria-modal="true">
            <h3>Delete this item?</h3>
            <p>This will permanently remove “{deleteTarget.title}”.</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteTarget.id)}>Delete</button>
            </div>
          </div>
        </div>
      )}
      <div style={{ marginBottom: '2rem' }}>
        <h2>Dashboard Overview</h2>
        <p style={{ color: 'var(--text-muted)' }}>System statistics and latest reports.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
        <StatCard label="Total Items" value={stats?.total_items} loading={loading} />
        <StatCard label="Open" value={stats?.open_items} loading={loading} />
        <StatCard label="Pending Claims" value={stats?.pending_claims} loading={loading} />
        <StatCard label="Returned" value={stats?.returned_items} loading={loading} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3>Recently Reported</h3>
        <button className="btn btn-primary btn-sm" onClick={() => onNavigate('report')}>+ Report Item</button>
      </div>
      <div className="grid">
        {items.slice(0, 6).map(item => (
          <div key={item.id} className="card glass">
            {item.image_url ? <img src={item.image_url} alt={item.title} /> : <div style={{ height: '200px', background: 'rgba(255,255,255,0.05)' }}></div>}
            <div className="card-content">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', padding: '2px 8px', borderRadius: '10px', fontSize: '12px' }}>{item.category}</span>
                <span className={`badge badge-${item.status}`}>{item.status}</span>
              </div>
              <h3>{item.title}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{item.description}</p>
              {session?.user?.id === item.user_id && (
                <button onClick={() => setDeleteTarget(item)} className="btn btn-danger btn-sm" style={{ width: '100%', marginTop: '15px' }}>Delete My Post</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function StatCard({ label, value, loading }) {
  return (
    <div className="stat-card glass">
      <div className="stat-value">{loading ? '...' : value ?? '0'}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}