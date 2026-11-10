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

  // Comments Sheet State
  const [showComments, setShowComments] = useState<boolean>(false);
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [newComment, setNewComment] = useState<string>('');
  const [isPostingComment, setIsPostingComment] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchReels = async () => {
    setIsLoading(true);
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
      // ignore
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
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-cyan-400" />
            Civic Development Reels
          </h2>
          <p className="text-xs text-slate-400">
            Ground-level progress updates submitted by ward officials and citizens.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Sort Filter */}
          <div className="flex items-center rounded-xl bg-slate-900 border border-slate-800 p-1">
            <button
              onClick={() => setSortBy('latest')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                sortBy === 'latest' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3 h-3" /> Latest
            </button>
            <button
              onClick={() => setSortBy('trending')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                sortBy === 'trending' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-3 h-3" /> Trending
            </button>
          </div>

          {/* Upload Reel button for Nagar Sevak / Admin */}
          {hasRole(['NAGAR_SEVAK', 'ADMIN', 'OFFICER']) && onOpenUpload && (
            <button
              onClick={onOpenUpload}
              className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-glow-cyan flex items-center gap-1.5 hover:from-cyan-300"
            >
              <Upload className="w-3.5 h-3.5" /> Post Reel
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="h-96 flex items-center justify-center text-xs text-cyan-400">
          Loading Development Reels...
        </div>
      ) : reels.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-slate-900/80 border border-slate-800 text-slate-400 text-sm">
          No development reels available for this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* Main Reel Viewport (Mobile Vertical Phone Aspect) */}
          <div className="md:col-span-8 lg:col-span-7 mx-auto w-full max-w-sm">
            <div className="relative rounded-3xl overflow-hidden bg-black border-2 border-cyan-500/30 shadow-2xl aspect-[9/16]">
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
                  <div className="w-16 h-16 rounded-full bg-cyan-500/80 text-slate-950 flex items-center justify-center pl-1 shadow-glow-cyan animate-pulse">
                    <Play className="w-8 h-8 fill-slate-950" />
                  </div>
                </div>
              )}

              {/* Sound Toggle Button */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="absolute top-4 left-4 p-2 rounded-full bg-slate-950/60 text-white backdrop-blur-md hover:bg-slate-900 border border-slate-700/60 z-20"
                aria-label="Toggle Sound"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
              </button>

              {/* Shown only when an administrator has marked the reel as officially verified */}
              {currentReel.is_official_verified && (
                <div className="absolute top-4 right-4 bg-emerald-950/80 backdrop-blur-md border border-emerald-500/40 text-emerald-300 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 z-20 shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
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
                      ? 'bg-rose-600 border-rose-400 text-white shadow-lg scale-110'
                      : 'bg-slate-900/70 border-slate-700 text-white group-hover:bg-slate-800'
                  }`}>
                    <Heart className={`w-5 h-5 ${currentReel.is_liked_by_me ? 'fill-white' : ''}`} />
                  </div>
                  <span className="text-[11px] font-bold text-white shadow-sm">
                    {currentReel.likes_count}
                  </span>
                </button>

                {/* Comment */}
                <button
                  onClick={handleOpenComments}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-11 h-11 rounded-full bg-slate-900/70 border border-slate-700 flex items-center justify-center text-white group-hover:bg-slate-800 backdrop-blur-md transition-all">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-white shadow-sm">
                    {currentReel.comments_count}
                  </span>
                </button>

                {/* Share */}
                <button
                  onClick={handleShare}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className="w-11 h-11 rounded-full bg-slate-900/70 border border-slate-700 flex items-center justify-center text-white group-hover:bg-slate-800 backdrop-blur-md transition-all">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold text-white shadow-sm">Share</span>
                </button>
              </div>

              {/* Bottom Gradient & Info Overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-5 pt-12 z-10">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {currentReel.ward_number ? `Ward #${currentReel.ward_number}` : 'Ward not assigned'}
                  </span>
                  {currentReel.project_title && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 line-clamp-1">
                      {currentReel.project_title}
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-black text-white leading-snug line-clamp-2">
                  {currentReel.title}
                </h3>

                {currentReel.description && (
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                    {currentReel.description}
                  </p>
                )}

                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2">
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
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 border border-slate-700 transition-all"
              >
                ← Previous Reel
              </button>
              <span className="text-xs text-slate-400 font-mono">
                {currentIndex + 1} of {reels.length}
              </span>
              <button
                onClick={nextReel}
                disabled={currentIndex === reels.length - 1}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 shadow-glow-cyan transition-all"
              >
                Next Reel →
              </button>
            </div>
          </div>

          {/* Reel List / Playlist Sidebar */}
          <div className="md:col-span-4 lg:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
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
                        ? 'bg-cyan-950/40 border-cyan-500/50 shadow-md ring-1 ring-cyan-500/30'
                        : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-slate-950 shrink-0 relative border border-slate-700">
                      {r.thumbnail_url ? (
                        <img src={r.thumbnail_url} alt={r.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-900 text-cyan-400">
                          <Play className="w-4 h-4" />
                        </div>
                      )}
                      <span className="absolute bottom-1 right-1 bg-black/80 px-1 py-0.2 rounded text-[8px] font-mono text-white">
                        {r.duration_seconds !== null && r.duration_seconds !== undefined ? `${r.duration_seconds}s` : '—'}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold text-cyan-400 block">
                        {r.ward_number ? `Ward #${r.ward_number}` : 'Ward not assigned'}
                      </span>
                      <h5 className={`text-xs font-bold line-clamp-2 ${isActive ? 'text-white' : 'text-slate-300'}`}>
                        {r.title}
                      </h5>
                      <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1">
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
          <div className="w-full max-w-lg bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-cyan-500/30 shadow-2xl p-5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-cyan-400" />
                Citizen Comments ({comments.length})
              </h3>
              <button
                onClick={() => setShowComments(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Comment List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 my-3 pr-1 space-y-3">
              {comments.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No comments yet. Be the first to encourage your ward team!
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="pt-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-cyan-300">{c.user_name}</span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-300 mt-1">{c.comment}</p>
                  </div>
                ))
              )}
            </div>

            {/* Post Comment Input */}
            <form onSubmit={handlePostComment} className="pt-2 border-t border-slate-800 flex items-center gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={isAuthenticated ? "Add your civic comment..." : "Sign in to post a comment"}
                disabled={!isAuthenticated || isPostingComment}
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={!isAuthenticated || !newComment.trim() || isPostingComment}
                className="px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs disabled:opacity-40 hover:bg-cyan-400 transition-all flex items-center gap-1"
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
