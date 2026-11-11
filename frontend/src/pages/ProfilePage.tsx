import React, { useId, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../components/layout/navConfig';
import { wardLabel } from '../utils/display';
import { api } from '../services/api';

/** Must match ChangePasswordRequest.new_password (min_length=6) in the backend. */
const MIN_PASSWORD_LENGTH = 6;

const Row: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => (
  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
    <dt className="text-sm font-medium text-fg-muted">{label}</dt>
    <dd className="text-sm text-fg sm:col-span-2">{value || <span className="text-fg-muted">Not assigned</span>}</dd>
  </div>
);

const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
  hint?: string;
}> = ({ label, value, onChange, autoComplete, error, hint }) => {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-fg">{label}</label>
      <input
        id={id}
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1 block h-11 w-full rounded-lg border bg-field px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-focus ${
          error ? 'border-danger' : 'border-line-strong'
        }`}
      />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-fg-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
};

type FieldErrors = Partial<Record<'current' | 'next' | 'confirm', string>>;

/** Change password via POST /auth/change-password (requires the current password). */
const ChangePasswordForm: React.FC = () => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    if (!current) e.current = 'Enter your current password.';
    if (next.length < MIN_PASSWORD_LENGTH) e.next = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    else if (next === current) e.next = 'The new password must be different from the current one.';
    if (confirm !== next) e.confirm = 'The passwords do not match.';
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSuccess(false);
    setServerError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setSubmitting(true);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not change the password.';
      if (/current password incorrect/i.test(msg)) {
        setErrors({ current: 'The current password is incorrect.' });
      } else {
        setServerError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-6 rounded-xl border border-line bg-card p-6" aria-labelledby="password-heading">
      <h2 id="password-heading" className="text-lg font-semibold text-fg">Change password</h2>
      <p className="mt-1 text-sm text-fg-secondary">
        Other devices where you are signed in stay signed in until their session expires.
      </p>
      <form className="mt-5 max-w-md space-y-4" onSubmit={onSubmit} noValidate>
        <PasswordField label="Current password" value={current} onChange={setCurrent}
          autoComplete="current-password" error={errors.current} />
        <PasswordField label="New password" value={next} onChange={setNext}
          autoComplete="new-password" error={errors.next} hint={`At least ${MIN_PASSWORD_LENGTH} characters.`} />
        <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm}
          autoComplete="new-password" error={errors.confirm} />

        {serverError && (
          <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {serverError}
          </p>
        )}
        {success && (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-fg">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            Password changed. Use the new password next time you sign in.
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Change password
        </button>
      </form>
    </section>
  );
};

/** Signed-in user's profile, from /auth/me. */
export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <section className="rounded-xl border border-line bg-card p-6" aria-labelledby="profile-heading">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-fg" aria-hidden="true">
            {user.full_name.charAt(0).toUpperCase()}
          </span>
          <div>
            <h1 id="profile-heading" className="text-xl font-bold text-fg">{user.full_name}</h1>
            <p className="text-sm text-fg-muted">{ROLE_LABEL[user.role]}</p>
          </div>
        </div>
        <dl className="mt-6 divide-y divide-line border-t border-line">
          <Row label="Email" value={user.email} />
          <Row label="Phone" value={user.phone} />
          <Row label="Role" value={ROLE_LABEL[user.role]} />
          <Row label="Ward" value={user.ward_id ? wardLabel(user.ward_number, user.ward_name) : null} />
          <Row label="Department" value={user.department_name} />
          {user.designation && <Row label="Designation" value={user.designation} />}
          {user.organization_name && <Row label="Organisation" value={user.organization_name} />}
        </dl>
      </section>
      <ChangePasswordForm />
    </div>
  );
};
