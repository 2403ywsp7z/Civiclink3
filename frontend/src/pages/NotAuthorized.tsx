import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME, ROLE_LABEL } from '../components/layout/navConfig';

/** Shown when a signed-in user opens a page their role cannot use. */
export const NotAuthorizedPage: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <ShieldX className="h-12 w-12 text-danger" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold text-fg">Not authorized</h1>
      <p className="mt-2 text-sm text-fg-secondary">
        {user
          ? `Your ${ROLE_LABEL[user.role]} account does not have access to this page.`
          : 'Your account does not have access to this page.'}
      </p>
      {user && (
        <Link
          to={ROLE_HOME[user.role]}
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
        >
          Go to my dashboard
        </Link>
      )}
    </div>
  );
};

export default NotAuthorizedPage;
