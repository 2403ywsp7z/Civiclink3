import React, { useState, useEffect, useRef } from 'react';
import { DevelopmentReel, ReelComment, Ward, Project } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import {
  Heart, MessageCircle, Share2, Bookmark, ShieldCheck,
  Play, Pause, Volume2, VolumeX, Upload, Sparkles,
  MapPin, Building2, Send, X, Flame, Clock, Filter
} from 'lucide-react';
import { LoadErrorBanner } from '../common/LoadErrorBanner';

interface DevelopmentReelViewerProps {
  initialWardId?: string;
  onOpenUpload?: () => void;
}

export const DevelopmentReelViewer: React.FC<DevelopmentReelViewerProps> = ({
  initialWardId,
  onOpenUpload,
}) => {
  const { user, isAuthenticated, hasRole } = useAuth();
  const { showToast } = useNotifications();

  const [reels, setReels] = useState<DevelopmentReel[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [filterWard, setFilterWard] = useState<string>(initialWardId || '');
  const [sortBy, setSortBy] = useState<'latest' | 'trending' | 'views'>('latest');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Comments Sheet State
  const [showComments, setShowComments] = useState<boolean>(false);
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [newComment, setNewComment] = useState<string>('');
  const [isPostingComment, setIsPostingComment] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchReels = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getReels({
        ward_id: filterWard || undefined,
        sort_by: sortBy,
      });
      setReels(data);
      if (currentIndex >= data.length) {
        setCurrentIndex(0);
      }
    } catch (e) {
      setReels([]);
      setLoadError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReels();
  }, [filterWard, sortBy]);

  const currentReel = reels[currentIndex];

  // Record view on reel change
  useEffect(() => {
    if (currentReel) {
      api.recordReelView(currentReel.id).catch(() => {});
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        if (isPlaying) {
          videoRef.current.play().catch(() => {});
        }
      }
    }
  }, [currentIndex, reels]);

  const handleToggleLike = async () => {
    if (!isAuthenticated) {
      showToast('info', 'Sign in Required', 'Please sign in as a citizen to like reels.');
      return;
    }
    if (!currentReel) return;

    try {
      const res = await api.toggleLikeReel(currentReel.id);
      setReels((prev) =>
        prev.map((r, i) =>
          i === currentIndex
            ? { ...r, likes_count: res.likes_count, is_liked_by_me: res.is_liked }
            : r
        )
      );
    } catch (e: any) {
      showToast('error', 'Error', e.message);
    }
  };

  const handleOpenComments = async () => {
    if (!currentReel) return;
    setShowComments(true);
    try {
      const c = await api.getReelComments(currentReel.id);
      setComments(c);
    } catch (e) {
      // ignore
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('info', 'Sign in Required', 'Please sign in to post a comment.');
      return;
    }
    if (!newComment.trim() || !currentReel) return;

    setIsPostingComment(true);
    try {
      const created = await api.addReelComment(currentReel.id, newComment.trim());
      setComments((prev) => [...prev, created]);
      setNewComment('');
      setReels((prev) =>
        prev.map((r, i) =>
          i === currentIndex ? { ...r, comments_count: r.comments_count + 1 } : r
        )
      );
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleShare = async () => {
    if (!currentReel) return;
    try {
      await navigator.clipboard.writeText(currentReel.video_url);
      showToast('success', 'Link Copied', 'Reel video link copied to clipboard.');
    } catch {
      showToast('error', 'Copy Failed', 'Clipboard access is not available in this browser.');
    }
  };

  const nextReel = () => {
    if (currentIndex < reels.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const prevReel = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header and Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-fg flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            Civic Development Reels
          </h2>
          <p className="text-xs text-fg-muted">
            Ground-level progress updates submitted by ward officials and citizens.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Sort Filter */}
          <div className="flex items-center rounded-xl bg-card border border-line p-1">
            <button
              onClick={() => setSortBy('latest')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                sortBy === 'latest' ? 'bg-primary text-primary-fg shadow-sm' : 'text-fg-muted hover:text-primary-fg'
              }`}
            >
              <Clock className="w-3 h-3" /> Latest
            </button>
            <button
              onClick={() => setSortBy('trending')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                sortBy === 'trending' ? 'bg-primary text-primary-fg shadow-sm' : 'text-fg-muted hover:text-primary-fg'
              }`}
            >
              <Flame className="w-3 h-3" /> Trending
            </button>
          </div>

          {/* Upload Reel button for Nagar Sevak / Admin */}
          {hasRole(['NAGAR_SEVAK', 'ADMIN', 'OFFICER']) && onOpenUpload && (
            <button
              onClick={onOpenUpload}
              className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-gradient-to-r from-primary to-success text-primary-fg shadow-glow-cyan flex items-center gap-1.5 hover:from-primary"
            >
              <Upload className="w-3.5 h-3.5" /> Post Reel
            </button>
          )}
        </div>
      </div>

      <LoadErrorBanner message={loadError} onRetry={fetchReels} />
      {isLoading ? (
        <div className="h-96 flex items-center justify-center text-xs text-primary">
          Loading Development Reels...
        </div>
      ) : reels.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-card/80 border border-line text-fg-muted text-sm">
          No development reels available for this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* Main Reel Viewport (Mobile Vertical Phone Aspect) */}
          <div className="md:col-span-8 lg:col-span-7 mx-auto w-full max-w-sm">
            <div className="relative rounded-3xl overflow-hidden bg-black border-2 border-primary/30 shadow-2xl aspect-[9/16]">
              {/* Video Element */}
              <video
                ref={videoRef}
                src={currentReel.video_url}
                poster={currentReel.thumbnail_url}
                playsInline
                loop
                muted={isMuted}
                autoPlay={isPlaying}
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-full h-full object-cover cursor-pointer"
              />

              {/* Play / Pause indicator overlay on click */}
              {!isPlaying && (
                <div
                  onClick={() => setIsPlaying(true)}
                  className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-full bg-primary/15 text-fg flex items-center justify-center pl-1 shadow-glow-cyan animate-pulse">
                    <Play className="w-8 h-8 fill-fg-muted" />
                  </div>
                </div>
              )}

              {/* Sound Toggle Button */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="absolute top-4 left-4 p-2 rounded-full bg-page/60 text-fg backdrop-blur-md hover:bg-card border border-line/60 z-20"
                aria-label="Toggle Sound"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-primary" />}
              </button>

              {/* Shown only when an administrator has marked the reel as officially verified */}
              {currentReel.is_official_verified && (
                <div className="absolute top-4 right-4 bg-success/15 backdrop-blur-md border border-success/40 text-success text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 z-20 shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5 text-success" />
                  Marked official by admin
                </div>
              )}

              {/* Right Side Social Actions Rail */}
              <div className="absolute right-3 bottom-20 flex flex-col items-center gap-4 z-20">
                {/* Like */}
                <button
                  onClick={handleToggleLike}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-all ${
                    currentReel.is_liked_by_me
                      ? 'bg-danger border-danger text-primary-fg shadow-lg scale-110'
                      : 'bg-card/70 border-line text-fg group-hover:bg-card-muted'
                  }`}>
                    <Heart className={`w-5 h-5 ${currentReel.is_liked_by_me ? 'fill-white' : ''}`} />
                  </div>
                  <span className="text-[11px] font-bold text-fg shadow-sm">
                    {currentReel.likes_count}
                  </span>
                </button>

                {/* Comment */}
                <button
                  onClick={handleOpenComments}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-11 h-11 rounded-full bg-card/70 border border-line flex items-center justify-center text-fg group-hover:bg-card-muted backdrop-blur-md transition-all">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-fg shadow-sm">
                    {currentReel.comments_count}
                  </span>
                </button>

                {/* Share */}
                <button
                  onClick={handleShare}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-11 h-11 rounded-full bg-card/70 border border-line flex items-center justify-center text-fg group-hover:bg-card-muted backdrop-blur-md transition-all">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold text-fg shadow-sm">Share</span>
                </button>
              </div>

              {/* Bottom Gradient & Info Overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-page via-page/80 to-transparent p-5 pt-12 z-10">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-primary/15 text-primary border border-primary/30 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {currentReel.ward_number ? `Ward #${currentReel.ward_number}` : 'Ward not assigned'}
                  </span>
                  {currentReel.project_title && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-card-muted text-fg-secondary line-clamp-1">
                      {currentReel.project_title}
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-black text-fg leading-snug line-clamp-2">
                  {currentReel.title}
                </h3>

                {currentReel.description && (
                  <p className="text-xs text-fg-secondary mt-1 line-clamp-2">
                    {currentReel.description}
                  </p>
                )}

                <div className="flex items-center justify-between text-[10px] text-fg-muted mt-2">
                  <span>Author: {currentReel.author_name || 'Data unavailable'}</span>
                  <span>{(currentReel.views_count ?? 0).toLocaleString()} Views</span>
                </div>
              </div>
            </div>

            {/* Prev / Next Swipe Controls */}
            <div className="flex items-center justify-between mt-4 px-2">
              <button
                onClick={prevReel}
                disabled={currentIndex === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-card-muted hover:bg-line text-fg-secondary disabled:opacity-40 border border-line transition-all"
              >
                ← Previous Reel
              </button>
              <span className="text-xs text-fg-muted font-mono">
                {currentIndex + 1} of {reels.length}
              </span>
              <button
                onClick={nextReel}
                disabled={currentIndex === reels.length - 1}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-primary text-primary-fg hover:bg-primary-hover disabled:opacity-40 shadow-glow-cyan transition-all"
              >
                Next Reel →
              </button>
            </div>
          </div>

          {/* Reel List / Playlist Sidebar */}
          <div className="md:col-span-4 lg:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-fg-muted mb-2">
              Ward Development Feed
            </h4>
            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {reels.map((r, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <div
                    key={r.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      isActive
                        ? 'bg-primary/15 border-primary/50 shadow-md ring-1 ring-primary/30'
                        : 'bg-card/60 border-line hover:bg-card-muted/60'
                    }`}
                  >
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-page shrink-0 relative border border-line">
                      {r.thumbnail_url ? (
                        <img src={r.thumbnail_url} alt={r.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-card text-primary">
                          <Play className="w-4 h-4" />
                        </div>
                      )}
                      <span className="absolute bottom-1 right-1 bg-black/80 px-1 py-0.2 rounded text-[8px] font-mono text-white">
                        {r.duration_seconds !== null && r.duration_seconds !== undefined ? `${r.duration_seconds}s` : '—'}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold text-primary block">
                        {r.ward_number ? `Ward #${r.ward_number}` : 'Ward not assigned'}
                      </span>
                      <h5 className={`text-xs font-bold line-clamp-2 ${isActive ? 'text-fg' : 'text-fg-secondary'}`}>
                        {r.title}
                      </h5>
                      <div className="flex items-center gap-3 text-[10px] text-fg-muted mt-1">
                        <span>❤️ {r.likes_count}</span>
                        <span>💬 {r.comments_count}</span>
                        <span>👁️ {r.views_count}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* Comments Drawer / Modal */}
      {showComments && currentReel && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-card rounded-t-3xl sm:rounded-3xl border border-primary/30 shadow-2xl p-5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="text-sm font-bold text-fg flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-primary" />
                Citizen Comments ({comments.length})
              </h3>
              <button
                onClick={() => setShowComments(false)}
                className="text-fg-muted hover:text-fg p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Comment List */}
            <div className="flex-1 overflow-y-auto divide-y divide-line/60 my-3 pr-1 space-y-3">
              {comments.length === 0 ? (
                <div className="py-12 text-center text-xs text-fg-muted">
                  No comments yet. Be the first to encourage your ward team!
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="pt-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary">{c.user_name}</span>
                      <span className="text-[10px] text-fg-muted">
                        {new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-fg-secondary mt-1">{c.comment}</p>
                  </div>
                ))
              )}
            </div>

            {/* Post Comment Input */}
            <form onSubmit={handlePostComment} className="pt-2 border-t border-line flex items-center gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={isAuthenticated ? "Add your civic comment..." : "Sign in to post a comment"}
                disabled={!isAuthenticated || isPostingComment}
                className="flex-1 px-4 py-2.5 rounded-xl bg-page border border-line text-fg text-xs outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!isAuthenticated || !newComment.trim() || isPostingComment}
                className="px-4 py-2.5 rounded-xl bg-primary text-primary-fg font-bold text-xs disabled:opacity-40 hover:bg-primary-hover transition-all flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
