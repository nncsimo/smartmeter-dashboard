import { useState, useEffect, lazy, Suspense } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import Login from './components/Login';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import ForcePasswordChange from './components/ForcePasswordChange';
import toast from 'react-hot-toast';

const Dashboard = lazy(() => import('./components/Dashboard'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const API_URL = import.meta.env.VITE_API_URL || '';
const LoadingFallback = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    fontSize: '1.2rem'
  }}>
    Lädt...
  </div>
);

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [view, setView] = useState('login'); // 'login', 'forgot', 'reset'
  const [resetToken, setResetToken] = useState(null);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    // Check for URL parameters
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const oauthCode = params.get('oauth_code');
    const oauthError = params.get('oauth_error');

    if (urlToken) {
      // Password reset flow
      setResetToken(urlToken);
      setView('reset');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (oauthCode) {
      // Nextcloud OAuth2 — exchange one-time code for JWT
      window.history.replaceState({}, document.title, window.location.pathname);
      fetch(`${API_URL}/auth/nextcloud/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: oauthCode }),
      })
        .then(r => r.json())
        .then(data => {
          if (data.success) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            setToken(data.token);
            setUser(data.user);
            setMustChangePassword(data.user.must_change_password || false);
          } else {
            toast.error('Nextcloud-Login fehlgeschlagen');
          }
          setLoading(false);
        })
        .catch(() => {
          toast.error('Nextcloud-Login fehlgeschlagen');
          setLoading(false);
        });
      return; // loading stays true until exchange completes
    } else if (oauthError) {
      window.history.replaceState({}, document.title, window.location.pathname);
      const errorMessages = {
        not_authorized: 'Ihr Nextcloud-Konto ist nicht für das Smartmeter-Dashboard freigeschaltet.',
        invalid_state: 'Sicherheitsfehler beim Login. Bitte versuchen Sie es erneut.',
        token_failed: 'Authentifizierung fehlgeschlagen. Bitte versuchen Sie es erneut.',
        server_error: 'Serverfehler beim Login. Bitte versuchen Sie es erneut.',
      };
      toast.error(errorMessages[oauthError] || 'Nextcloud-Login fehlgeschlagen');
    }

    if (storedToken && storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setToken(storedToken);
      setUser(parsedUser);
      setMustChangePassword(parsedUser.must_change_password || false);
    }
    setLoading(false);
  }, []);

  const handleLogin = async (username, password) => {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error('Login fehlgeschlagen: ' + error.message);
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setMustChangePassword(data.user.must_change_password || false);
      setView('login');
      
      return { success: true };
    } catch (err) {
		console.error('Login error:', err);
		return { success: false, error: err.message };
	}
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setMustChangePassword(false);
    setView('login');
  };

  const handlePasswordChanged = () => {
    const updatedUser = { ...user, must_change_password: false };
    setUser(updatedUser);
    setMustChangePassword(false);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  if (loading) {
    return (
      <ThemeProvider>
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          color: 'white',
          fontSize: '1.2rem',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
          Lädt...
        </div>
      </ThemeProvider>
    );
  }

  // Reset Password View
  if (view === 'reset') {
    return (
      <ThemeProvider>
        <ResetPassword
          token={resetToken}
          onSuccess={() => {
            setView('login');
            toast.success('Passwort erfolgreich zurückgesetzt! Sie können sich jetzt anmelden.');
          }}
          onBack={() => setView('login')}
          apiUrl={API_URL}
        />
      </ThemeProvider>
    );
  }

  // Forgot Password View
  if (view === 'forgot') {
    return (
      <ThemeProvider>
        <ForgotPassword
          onBack={() => setView('login')}
          apiUrl={API_URL}
        />
      </ThemeProvider>
    );
  }

  // Not logged in - Login View
  if (!user || !token) {
    return (
      <ThemeProvider>
        <Login 
          onLogin={handleLogin}
          onForgotPassword={() => setView('forgot')}
        />
      </ThemeProvider>
    );
  }

  // Logged in but must change password
  if (mustChangePassword) {
    return (
      <ThemeProvider>
        <ForcePasswordChange
          user={user}
          token={token}
          onPasswordChanged={handlePasswordChanged}
          apiUrl={API_URL}
        />
      </ThemeProvider>
    );
  }

  // Logged in - Main App
  return (
    <ThemeProvider>
    <Suspense fallback={<LoadingFallback />}> {/* ✅ NEU */}
      <div style={{ minHeight: '100vh' }}>
        {user.role === 'admin' ? (
          <AdminPanel user={user} token={token} onLogout={handleLogout} apiUrl={API_URL} />
        ) : (
          <Dashboard user={user} token={token} onLogout={handleLogout} apiUrl={API_URL} />
        )}
      </div>
    </Suspense>
  </ThemeProvider>
  );
}

export default App;