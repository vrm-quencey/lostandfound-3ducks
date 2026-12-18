import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { friendly } from '../lib/errors';
import logo from '../images/logo.png';

export default function AuthForm({ onAuthenticated }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [emailErrorOverride, setEmailErrorOverride] = useState('');

  const emailError = emailErrorOverride || ((touched.email || submitted)
    ? (!email.trim()
        ? 'Enter your email address.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
          ? 'Enter a valid email address.'
          : '')
    : '');

  const passwordError = (touched.password || submitted)
    ? (!password
        ? 'Enter your password.'
        : isSignUp && password.length < 8
          ? 'Password must be at least 8 characters.'
          : '')
    : '';

  const handleAuth = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');
    setSuccessMessage('');

    if (
      !email.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ||
      !password ||
      (isSignUp && password.length < 8)
    ) {
      return;
    }

    setBusy(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password
        });
        if (error) throw error;

        if (data.user?.identities?.length === 0) {
          setEmailErrorOverride('An account with this email already exists.');
          return;
        }

        // Norynne's requested exact success message
        setSuccessMessage(
          'Your account has been successfully created! Please check your Gmail inbox for the confirmation email.'
        );

        setIsSignUp(false);
        setPassword('');
        setTouched({});
        setSubmitted(false);
        setEmailErrorOverride('');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (error) throw error;
        if (onAuthenticated) onAuthenticated();
      }
    } catch (err) {
      console.error(err);
      if (
        isSignUp &&
        /already (registered|exists)|user already/i.test(err.message || '')
      ) {
        setEmailErrorOverride('An account with this email already exists.');
      } else {
        setFormError(friendly(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem', textAlign: 'center' }}>
        <img src={logo} alt="CSU Logo" style={{ height: '80px', marginBottom: '1rem', objectFit: 'contain' }} />

        <h2 style={{ marginBottom: '1.5rem' }}>
          {isSignUp ? 'Create Account' : 'Welcome Back'}
        </h2>

        <form onSubmit={handleAuth} noValidate>
          <div className="form-group">
            <label htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                setEmailErrorOverride('');
                setFormError('');
              }}
              onBlur={() => setTouched(t => ({ ...t, email: true }))}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'auth-email-error' : undefined}
              className={emailError ? 'input-invalid' : ''}
            />
            {emailError && (
              <p className="field-error" id="auth-email-error">
                {emailError}
              </p>
            )}
          </div>

          <div className="form-group" style={{ textAlign: 'left' }}>
            <label htmlFor="auth-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder=""
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  setTouched(t => ({ ...t, password: true }));
                  setFormError('');
                }}
                onBlur={() => setTouched(t => ({ ...t, password: true }))}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'auth-password-error' : undefined}
                className={passwordError ? 'input-invalid' : ''}
                style={{ paddingRight: '3rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--csu-gold)',
                  fontSize: '0.85rem',
                  fontWeight: 'bold'
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {passwordError && (
              <p className="field-error" id="auth-password-error">
                {passwordError}
              </p>
            )}
            {isSignUp && !passwordError && (
              <p className="field-hint">Use at least 8 characters.</p>
            )}
          </div>

          {formError && (
            <p className="auth-message auth-message-error" role="alert">
              {formError}
            </p>
          )}
          {successMessage && (
            <p className="auth-message auth-message-success" role="status">
              {successMessage}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '1rem' }}
            disabled={busy}
          >
            {busy ? 'Please wait...' : isSignUp ? 'Sign Up' : 'Log In'}
          </button>
        </form>

        <p
          style={{
            cursor: 'pointer',
            color: 'var(--text-muted)',
            marginTop: '1.5rem',
            fontSize: '0.9rem'
          }}
          onClick={() => {
            setIsSignUp(!isSignUp);
            setTouched({});
            setSubmitted(false);
            setFormError('');
            setSuccessMessage('');
            setEmailErrorOverride('');
          }}
        >
          {isSignUp ? 'Already have an account? Log In' : 'Need an account? Sign Up'}
        </p>
      </div>
    </div>
  );
}