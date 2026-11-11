import React from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../components/layout/navConfig';
import { wardLabel } from '../utils/display';

const Row: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => (
  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
    <dt className="text-sm font-medium text-fg-muted">{label}</dt>
    <dd className="text-sm text-fg sm:col-span-2">{value || <span className="text-fg-muted">Not assigned</span>}</dd>
  </div>
);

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
    </div>
  );
};
