import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, Share2 } from 'lucide-react';

export default function ReferralRedirectPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!slug) {
      navigate('/', { replace: true });
      return;
    }

    const ref = searchParams.get('ref') ?? '';
    const source = searchParams.get('src') ?? 'direct';

    const target = new URL(`${window.location.origin}/join/${slug}`);
    if (ref) target.searchParams.set('ref', ref);

    ['src', 'utm_source', 'utm_medium', 'utm_campaign'].forEach((key) => {
      const val = searchParams.get(key);
      if (val) target.searchParams.set(key, val);
    });

    const payload = {
      projectSlug: slug,
      referralCode: ref || undefined,
      source,
      referrer: document.referrer || undefined,
      userAgent: navigator.userAgent,
      visitedAt: new Date().toISOString(),
      landingPath: `${window.location.pathname}${window.location.search}`,
    };

    // Fire-and-forget tracking: redirect continues even if tracking fails.
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        navigator.sendBeacon('/api/public/referral-click/track', blob);
      } else {
        fetch('/api/public/referral-click/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {
          // Ignore tracking failures; redirect must continue.
        });
      }
    } catch {
      // Ignore tracking failures; redirect must continue.
    }

    const t = window.setTimeout(() => {
      window.location.replace(target.toString());
    }, 120);

    return () => window.clearTimeout(t);
  }, [slug, searchParams, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-8 py-10 text-center w-full max-w-sm">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-100 mb-4">
          <Share2 size={26} className="text-emerald-600" />
        </div>
        <h1 className="text-xl font-bold text-gray-900">Opening Referral Link</h1>
        <p className="text-sm text-gray-500 mt-1 mb-4">Redirecting you to the join page...</p>
        <div className="flex items-center justify-center gap-2 text-gray-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Please wait</span>
        </div>
      </div>
    </div>
  );
}
