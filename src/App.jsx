import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import AuthForm from './components/AuthForm';
import Dashboard from './pages/Dashboard';
import RecordsList from './pages/RecordsList';
import ReportItem from './pages/ReportItem';
import logo from './images/logo.png';
import NotificationBell from './components/NotificationBell';
import './index.css';

function App() {
  const [session, setSession] = useState(null);
  const [view, setView] = useState('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => subscription.unsubscribe();
  }, []);

  if (!session) return <AuthForm onAuthenticated={() => setView('dashboard')} />;

  return (
    <>
      <div className="liquid-bg">
        <div className="liquid-blob b1"></div>
        <div className="liquid-blob b2"></div>
        <div className="liquid-blob b3"></div>
      </div>
      
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1rem' }}>
        <nav className="navbar glass">
          {/* Brand */}
          <div className="nav-brand">
            <img src={logo} alt="CSU Logo" style={{ height: '35px', width: 'auto' }} />
            <span>CSU Lost & Found</span>
          </div>
          
          {/* Navigation Links */}
          <div className="nav-links">
            <a href="#" onClick={() => setView('dashboard')} className={view === 'dashboard' ? 'active' : ''}>Dashboard</a>
            <a href="#" onClick={() => setView('records')} className={view === 'records' ? 'active' : ''}>Records</a>
            
            {/* Highlighted Report Button */}
            <button 
              className="btn btn-primary btn-sm" 
              onClick={() => setView('report')} 
              style={{ marginLeft: '10px' }}
            >
              + Report Item
            </button>
          </div>

          {/* User Profile & Logout */}
          <div className="nav-user">
            <NotificationBell userId={session.user.id} onOpenNotification={() => setView('records')} />
            <span>{session.user.email}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => supabase.auth.signOut()}>Log Out</button>
          </div>
        </nav>

        <main style={{ marginTop: '1.5rem' }}>
          {view === 'dashboard' && <Dashboard key={refreshKey} session={session} onNavigate={setView} />}
          {view === 'records' && <RecordsList key={refreshKey} session={session} />}
          {view === 'report' && <ReportItem session={session} onSuccess={() => setRefreshKey(k => k + 1)} setView={setView} />}
        </main>
      </div>
    </>
  );
}

export default App;
