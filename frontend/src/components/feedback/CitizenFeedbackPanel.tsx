import React, { useEffect, useState } from 'react';
import { MessageSquare, Star, Send, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { LoadErrorBanner } from '../common/LoadErrorBanner';
import type { CitizenFeedback } from '../../types';

const CATEGORIES = [
  'General Governance',
  'Sanitation & Garbage',
  'Roads & Traffic',
  'Water Supply',
  'Streetlights & Electricity',
  'Parks & Public Places',
  'Staff Behaviour',
  'Other',
];

const TITLE_MIN = 3;
const COMMENT_MIN = 10;

/** Citizen feedback to the ward: a form plus the citizen's own past feedback and any official reply. */
export const CitizenFeedbackPanel: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rating, setRating] = useState(0);
  const [isSending, setIsSending] = useState(false);

  const [mine, setMine] = useState<CitizenFeedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMine = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await api.getFeedback(user?.ward_id || undefined);
      setMine(list.filter((f) => f.citizen_id === user?.id));
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMine();
  }, [user?.id]);

  const titleOk = title.trim().length >= TITLE_MIN;
  const commentOk = comment.trim().length >= COMMENT_MIN;
  const canSend = titleOk && commentOk && rating > 0 && !isSending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setIsSending(true);
    try {
      const created = await api.submitFeedback({
        title: title.trim(),
        comment: comment.trim(),
        rating,
        category,
        ward_id: user?.ward_id || undefined,
      });
      showToast('success', 'Feedback sent', 'Thank you. Your ward office can now read and reply to it.');
      setMine((list) => [created, ...list]);
      setTitle('');
      setComment('');
      setRating(0);
      setCategory(CATEGORIES[0]);
    } catch (err: any) {
      showToast('error', 'Could not send feedback', err.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="p-6 rounded-3xl bg-card/90 border border-line shadow-xl space-y-4 text-sm">
        <div>
          <h2 className="text-lg font-bold text-fg flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" /> Share feedback with your ward
          </h2>
          <p className="text-xs text-fg-muted mt-1">
            Tell your Nagar Sevak what is working and what is not. For a specific problem that needs repair, use Report Issue instead.
          </p>
        </div>

        <div>
          <span id="fb-rating-label" className="block text-xs font-semibold text-fg-secondary mb-1">
            Overall rating *
          </span>
          <div role="radiogroup" aria-labelledby="fb-rating-label" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
                onClick={() => setRating(n)}
                className="p-1 rounded-lg hover:bg-card-muted"
              >
                <Star className={`w-7 h-7 ${n <= rating ? 'fill-warning text-warning' : 'text-line-strong'}`} />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="fb-category" className="block text-xs font-semibold text-fg-secondary mb-1">Topic</label>
            <select
              id="fb-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-primary"
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="fb-title" className="block text-xs font-semibold text-fg-secondary mb-1">Title *</label>
            <input
              id="fb-title"
              type="text"
              maxLength={255}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Garbage pickup is on time now"
              className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label htmlFor="fb-comment" className="block text-xs font-semibold text-fg-secondary mb-1">Your feedback *</label>
          <textarea
            id="fb-comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What did you notice? What should change?"
            className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-primary"
          />
          {comment.length > 0 && !commentOk && (
            <p className="text-xs text-fg-muted mt-1">Please write at least {COMMENT_MIN} characters.</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-fg-muted">
            {rating === 0 ? 'Pick a star rating to continue.' : 'Feedback is visible to your ward office.'}
          </span>
          <button
            type="submit"
            disabled={!canSend}
            className="px-5 py-2.5 rounded-xl font-bold bg-primary text-primary-fg hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send feedback
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-fg">My feedback ({mine.length})</h3>
          <button type="button" onClick={loadMine} className="text-xs font-bold text-primary flex items-center gap-1">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        <LoadErrorBanner message={loadError} onRetry={loadMine} />
        {!isLoading && !loadError && mine.length === 0 && (
          <p className="rounded-2xl border border-line bg-page p-4 text-sm text-fg-muted">You have not sent any feedback yet.</p>
        )}
        {mine.map((f) => (
          <article key={f.id} className="p-4 rounded-2xl bg-card border border-line space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-fg">{f.title}</h4>
              <span className="flex" aria-label={`${f.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`w-4 h-4 ${n <= f.rating ? 'fill-warning text-warning' : 'text-line-strong'}`} />
                ))}
              </span>
            </div>
            <p className="text-xs text-fg-muted">
              {f.category} · {new Date(f.created_at).toLocaleDateString()}
            </p>
            <p className="text-sm text-fg-secondary">{f.comment}</p>
            {f.official_response ? (
              <div className="rounded-xl bg-success/10 border border-success/30 p-3 text-sm">
                <p className="text-xs font-bold text-success mb-1">
                  Reply{f.responded_by_name ? ` from ${f.responded_by_name}` : ''}
                </p>
                <p className="text-fg">{f.official_response}</p>
              </div>
            ) : (
              <p className="text-xs text-fg-muted italic">No reply yet.</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
};
