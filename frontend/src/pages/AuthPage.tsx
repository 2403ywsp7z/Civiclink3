import React, { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, Layers, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';
import type { Ward } from '../types';
import type { LoginRedirectState } from '../routes/ProtectedRoute';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
}

/** Must match RegisterRequest in backend/app/schemas/auth.py. */
const MIN_PASSWORD = 6;
const MIN_NAME = 2;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,18}$/;

type Field = 'fullName' | 'email' | 'phone' | 'password' | 'confirm';
type FieldErrors = Partial<Record<Field, React.ReactNode>>;

const inputClass = (invalid: boolean) =>
  `block h-11 w-full rounded-lg border bg-field px-3 text-sm text-fg placeholder:text-fg-muted outline-none focus:ring-2 focus:ring-focus ${
    invalid ? 'border-danger' : 'border-line-strong'
  }`;

const FieldShell: React.FC<{
  id: string;
  label: string;
  optional?: boolean;
  error?: React.ReactNode;
  hint?: string;
  children: React.ReactNode;
}> = ({ id, label, optional, error, hint, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-fg">
      {label} {optional && <span className="font-normal text-fg-muted">(optional)</span>}
    </label>
    <div className="mt-1">{children}</div>
    {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-fg-muted">{hint}</p>}
    {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger">{error}</p>}
  </div>
);

const describedBy = (id: string, error?: React.ReactNode, hint?: string) =>
  [error ? `${id}-error` : hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

/** Password input with a show/hide toggle. */
const PasswordInput: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: React.ReactNode;
  hint?: string;
}> = ({ id, value, onChange, autoComplete, error, hint }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${inputClass(!!error)} pr-12`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls={id}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-fg-muted hover:text-fg focus:outline-none focus:ring-2 focus:ring-focus"
      >
        {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
};

/**
 * Sign in and citizen registration. After success, PublicOnly (routes/guards)
 * sends the user to the page they wanted or their role's dashboard.
 */
export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'login' }) => {
  const mode = initialMode;
  const { login, register, sessionExpired } = useAuth();
  const location = useLocation();
  const redirectState = (location.state as LoginRedirectState | null) ?? {};
  const uid = useId();
  const ids = {
    fullName: `${uid}-name`, email: `${uid}-email`, phone: `${uid}-phone`,
    ward: `${uid}-ward`, password: `${uid}-password`, confirm: `${uid}-confirm`,
  };

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [wardId, setWardId] = useState('');
  const [wards, setWards] = useState<Ward[]>([]);
  const [wardsFailed, setWardsFailed] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mode !== 'register') return;
    const ctrl = new AbortController();
    api.getWards()
      .then((w) => { if (!ctrl.signal.aborted) setWards(w); })
      .catch(() => { if (!ctrl.signal.aborted) setWardsFailed(true); });
    return () => ctrl.abort();
  }, [mode]);

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    if (!email.trim()) e.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address, like name@example.com.';
    if (mode === 'login') {
      if (!password) e.password = 'Enter your password.';
      return e;
    }
    if (fullName.trim().length < MIN_NAME) e.fullName = 'Enter your full name.';
    if (phone.trim() && !PHONE_RE.test(phone.trim())) e.phone = 'Enter a valid phone number, digits only (a leading + is allowed).';
    if (password.length < MIN_PASSWORD) e.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (confirmPassword !== password) e.confirm = 'The passwords do not match.';
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const first = (Object.keys(e) as Field[])[0];
      document.getElementById(ids[first])?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
          confirm_password: confirmPassword,
          ward_id: wardId || undefined,
        });
      }
      // Navigation happens in PublicOnly once the user is set.
    } catch (err) {
      const status = err instanceof ApiError ? err.status : -1;
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      if (mode === 'login' && status === 401) {
        setFormError('Incorrect email or password.');
      } else if (mode === 'register' && status === 409) {
        setErrors({
          email: (
            <>
              An account with this email already exists.{' '}
              <Link to="/login" className="font-medium text-link underline">Sign in instead</Link>
            </>
          ),
        });
        document.getElementById(ids.email)?.focus();
      } else if (status === 0) {
        setFormError('Cannot reach the server. Check your connection and try again.');
      } else if (status >= 500) {
        setFormError(`The server had a problem (error ${status}). Please try again later.`);
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const showExpired = mode === 'login' && (sessionExpired || redirectState.reason === 'expired');

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-fg">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-fg">
              {mode === 'login' ? 'Sign in to CivicLink' : 'Create a citizen account'}
            </h1>
            <p className="text-sm text-fg-secondary">
              {mode === 'login'
                ? 'Use the email and password for your account.'
                : 'Report and track civic issues in your ward.'}
            </p>
          </div>
        </div>

        {showExpired && (
          <div role="status" className="mt-5 flex gap-2 rounded-lg border border-warning/50 bg-warning/10 px-3 py-2.5 text-sm text-fg">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            Session expired. Please sign in again.
          </div>
        )}

        {mode === 'register' && (
          <p className="mt-5 rounded-lg bg-card-muted px-3 py-2.5 text-sm text-fg-secondary">
            Accounts created here are citizen accounts. Staff accounts are set up by a municipal administrator.
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {mode === 'register' && (
            <FieldShell id={ids.fullName} label="Full name" error={errors.fullName}>
              <input
                id={ids.fullName}
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                aria-invalid={errors.fullName ? true : undefined}
                aria-describedby={describedBy(ids.fullName, errors.fullName)}
                className={inputClass(!!errors.fullName)}
              />
            </FieldShell>
          )}

          <FieldShell id={ids.email} label="Email address" error={errors.email}>
            <input
              id={ids.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete={mode === 'login' ? 'username' : 'email'}
              placeholder="name@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describedBy(ids.email, errors.email)}
              className={inputClass(!!errors.email)}
            />
          </FieldShell>

          {mode === 'register' && (
            <>
              <FieldShell id={ids.phone} label="Mobile number" optional error={errors.phone}>
                <input
                  id={ids.phone}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={describedBy(ids.phone, errors.phone)}
                  className={inputClass(!!errors.phone)}
                />
              </FieldShell>
              <FieldShell
                id={ids.ward}
                label="Your ward"
                optional
                hint={wardsFailed ? 'The ward list could not be loaded. You can set your ward later.' : undefined}
              >
                <select
                  id={ids.ward}
                  value={wardId}
                  onChange={(e) => setWardId(e.target.value)}
                  aria-describedby={wardsFailed ? `${ids.ward}-hint` : undefined}
                  className={inputClass(false)}
                >
                  <option value="">Select your ward</option>
                  {wards.map((w) => (
                    <option key={w.id} value={w.id}>Ward #{w.ward_number}: {w.name}</option>
                  ))}
                </select>
              </FieldShell>
            </>
          )}

          <FieldShell
            id={ids.password}
            label="Password"
            error={errors.password}
            hint={mode === 'register' ? `At least ${MIN_PASSWORD} characters.` : undefined}
          >
            <PasswordInput
              id={ids.password}
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              error={errors.password}
              hint={mode === 'register' ? `At least ${MIN_PASSWORD} characters.` : undefined}
            />
          </FieldShell>

          {mode === 'register' && (
            <FieldShell id={ids.confirm} label="Confirm password" error={errors.confirm}>
              <PasswordInput
                id={ids.confirm}
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                error={errors.confirm}
              />
            </FieldShell>
          )}

          {formError && (
            <div role="alert" className="flex gap-2 rounded-lg border border-danger/50 bg-danger/10 px-3 py-2.5 text-sm text-fg">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-fg-secondary">
          {mode === 'login' ? (
            <>New to CivicLink? <Link to="/register" className="font-medium text-link underline">Create a citizen account</Link></>
          ) : (
            <>Already have an account? <Link to="/login" className="font-medium text-link underline">Sign in</Link></>
          )}
        </p>
      </div>
    </div>
  );
};

export default AuthPage;
