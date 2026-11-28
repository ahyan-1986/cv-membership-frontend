import {
  Building2, Phone, Mail, Globe, MapPin, FileText,
  Clock, ArrowLeft, ExternalLink, Shield,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProject } from '@/contexts/ProjectContext';

export default function AssociationProfilePage() {
  const { activeProject } = useProject();

  if (!activeProject) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-[var(--text-3)]">No active association selected.</p>
      </div>
    );
  }

  const p = activeProject;

  const addressParts = [p.address, p.city, p.state, p.postcode].filter(Boolean);
  const fullAddress = addressParts.join(', ');

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">

      {/* Back link */}
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-3)] hover:text-[var(--brand-hex)] transition-colors">
        <ArrowLeft size={14} /> Back to Dashboard
      </Link>

      {/* ── Banner + Logo hero ──────────────────────────────────────────── */}
      <div className="relative rounded-3xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm">
        {/* Banner */}
        <div className="h-48 sm:h-56 relative">
          {p.bannerUrl ? (
            <img src={p.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <>
              <div className="absolute inset-0 gradient-primary" />
              <div className="absolute inset-0 bg-[var(--brand-bg-hex)]" style={{ opacity: 0.3 }} />
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        </div>

        {/* Logo + Name overlay */}
        <div className="relative px-6 pb-6 -mt-14">
          <div className="flex items-end gap-4">
            <div className="w-24 h-24 rounded-2xl bg-[var(--bg-surface)] border-4 border-[var(--bg-surface)] shadow-lg overflow-hidden shrink-0">
              {p.logoUrl ? (
                <img src={p.logoUrl} alt={p.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[var(--hover-bg)]">
                  <Building2 size={36} className="text-[var(--brand-hex)]" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 pb-1">
              <h1 className="font-black text-2xl text-[var(--text-1)] leading-tight truncate">{p.name}</h1>
              {p.timezone && (
                <p className="flex items-center gap-1 text-xs text-[var(--text-3)] mt-1">
                  <Clock size={11} /> {p.timezone}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Description ─────────────────────────────────────────────────── */}
      {p.description && (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5">
          <h2 className="font-bold text-sm text-[var(--text-1)] mb-2">About</h2>
          <p className="text-sm text-[var(--text-2)] leading-relaxed whitespace-pre-line">{p.description}</p>
        </div>
      )}

      {/* ── Contact & Location ──────────────────────────────────────────── */}
      {(p.contactPhone || p.contactEmail || p.website || fullAddress) && (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 space-y-3">
          <h2 className="font-bold text-sm text-[var(--text-1)]">Contact & Location</h2>

          <div className="grid sm:grid-cols-2 gap-3">
            {p.contactPhone && (
              <a href={`tel:${p.contactPhone}`} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)] hover:ring-1 hover:ring-[var(--brand-hex)]/30 transition-all group">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                  <Phone size={16} className="text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-[var(--text-4)] uppercase tracking-wide">Phone</p>
                  <p className="text-sm font-semibold text-[var(--text-1)] group-hover:text-[var(--brand-hex)] transition-colors">{p.contactPhone}</p>
                </div>
              </a>
            )}

            {p.contactEmail && (
              <a href={`mailto:${p.contactEmail}`} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)] hover:ring-1 hover:ring-[var(--brand-hex)]/30 transition-all group">
                <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                  <Mail size={16} className="text-blue-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-[var(--text-4)] uppercase tracking-wide">Email</p>
                  <p className="text-sm font-semibold text-[var(--text-1)] group-hover:text-[var(--brand-hex)] transition-colors truncate">{p.contactEmail}</p>
                </div>
              </a>
            )}

            {p.website && (
              <a href={p.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)] hover:ring-1 hover:ring-[var(--brand-hex)]/30 transition-all group">
                <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                  <Globe size={16} className="text-purple-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-[var(--text-4)] uppercase tracking-wide">Website</p>
                  <p className="text-sm font-semibold text-[var(--text-1)] group-hover:text-[var(--brand-hex)] transition-colors truncate flex items-center gap-1">
                    {p.website.replace(/^https?:\/\//, '')} <ExternalLink size={10} className="shrink-0 opacity-40" />
                  </p>
                </div>
              </a>
            )}

            {fullAddress && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--hover-bg)]">
                <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <MapPin size={16} className="text-rose-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-[var(--text-4)] uppercase tracking-wide">Address</p>
                  <p className="text-sm font-semibold text-[var(--text-1)] leading-snug">{fullAddress}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Social Media ────────────────────────────────────────────────── */}
      {(p.facebookUrl || p.instagramUrl) && (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 space-y-3">
          <h2 className="font-bold text-sm text-[var(--text-1)]">Social Media</h2>
          <div className="flex flex-wrap gap-3">
            {p.facebookUrl && (
              <a href={p.facebookUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors group">
                <span className="text-lg">📘</span>
                <span className="text-sm font-semibold text-blue-700 group-hover:text-blue-800">Facebook</span>
                <ExternalLink size={10} className="text-blue-400" />
              </a>
            )}
            {p.instagramUrl && (
              <a href={p.instagramUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 transition-colors group">
                <span className="text-lg">📸</span>
                <span className="text-sm font-semibold text-pink-700 group-hover:text-pink-800">Instagram</span>
                <ExternalLink size={10} className="text-pink-400" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* ── Registration & Policy ─────────────────────────────────────── */}
      {(p.registrationNumber || p.policyUrl) && (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-5 space-y-4">
          <h2 className="font-bold text-sm text-[var(--text-1)]">Registration & Policy</h2>
          <div className="flex flex-wrap items-stretch gap-3">
            {p.registrationNumber && (
              <div className="flex items-center gap-3 flex-1 min-w-[200px] p-4 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/60">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Shield size={18} className="text-amber-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-amber-600/70 uppercase tracking-wide font-semibold">Registration No.</p>
                  <p className="text-sm font-bold text-[var(--text-1)] font-mono tracking-wide">{p.registrationNumber}</p>
                </div>
              </div>
            )}
            {p.policyUrl && (
              <a href={p.policyUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-3 flex-1 min-w-[200px] p-4 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/60 hover:shadow-md hover:border-blue-300 transition-all group">
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                  <FileText size={18} className="text-blue-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-blue-600/70 uppercase tracking-wide font-semibold">Association Policy</p>
                  <p className="text-sm font-bold text-[var(--text-1)] group-hover:text-[var(--brand-hex)] transition-colors flex items-center gap-1">
                    View Document <ExternalLink size={10} className="opacity-40" />
                  </p>
                </div>
              </a>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
