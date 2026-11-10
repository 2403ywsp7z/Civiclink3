import React from 'react';
import { Complaint } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import {
  MapPin, Clock, ShieldCheck, AlertCircle, Eye,
  Star, MessageSquare, CheckCircle, ChevronRight
} from 'lucide-react';

interface ComplaintCardProps {
  complaint: Complaint;
  onViewDetail?: (complaint: Complaint) => void;
  onRate?: (complaint: Complaint) => void;
}

export const ComplaintCard: React.FC<ComplaintCardProps> = ({
  complaint,
  onViewDetail,
  onRate,
}) => {
  const primaryImage =
    complaint.primary_image_url ||
    (complaint.evidence && complaint.evidence.length > 0 ? complaint.evidence[0].file_url : null);

  const verificationStatus =
    complaint.evidence && complaint.evidence.length > 0
      ? complaint.evidence[0].verification_status
      : 'UNVERIFIED';

  const isResolvedNotClosed = complaint.status === 'RESOLVED' && !complaint.is_closed_by_citizen;

  return (
    <div className="group rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 p-4 transition-all duration-300 hover:shadow-glow-cyan flex flex-col justify-between">
      <div>
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="font-mono text-[11px] font-bold text-cyan-400 bg-cyan-950/60 px-2.5 py-0.5 rounded-md border border-cyan-800/60">
            {complaint.tracking_number}
          </span>
          <StatusBadge status={complaint.status} type="complaint" />
        </div>

        {/* Media Thumbnail if available */}
        {primaryImage && (
          <div className="relative rounded-xl overflow-hidden aspect-video bg-slate-950 mb-3 border border-slate-800">
            <img
              src={primaryImage}
              alt={complaint.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute top-2 right-2">
              <StatusBadge status={verificationStatus} type="verification" size="sm" />
            </div>
            <div className="absolute bottom-2 left-2 bg-slate-950/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] font-semibold text-slate-300">
              {complaint.evidence_count} Evidence File(s)
            </div>
          </div>
        )}

        {/* Category & Ward */}
        <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1.5">
          <span className="font-semibold text-slate-300">{complaint.category.replace('_', ' ')}</span>
          <span>•</span>
          <span className="flex items-center gap-1 text-cyan-400">
            <MapPin className="w-3 h-3" />
            {complaint.ward_number ? `Ward #${complaint.ward_number}` : 'Ward not assigned'}
          </span>
        </div>

        {/* Title */}
        <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-1 mb-1">
          {complaint.title}
        </h4>

        {/* Description */}
        <p className="text-xs text-slate-400 line-clamp-2 mb-3">
          {complaint.description}
        </p>
      </div>

      {/* Footer Details & Action CTA */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
        <div className="text-slate-400 flex items-center gap-1 text-[11px]">
          <Clock className="w-3 h-3 text-slate-500" />
          {new Date(complaint.created_at).toLocaleDateString()}
        </div>

        <div className="flex items-center gap-2">
          {isResolvedNotClosed && onRate && (
            <button
              onClick={() => onRate(complaint)}
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40 flex items-center gap-1"
            >
              <Star className="w-3.5 h-3.5 fill-emerald-400" /> Rate
            </button>
          )}

          {onViewDetail && (
            <button
              onClick={() => onViewDetail(complaint)}
              className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 border border-slate-700 transition-all flex items-center gap-1"
            >
              Details
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
