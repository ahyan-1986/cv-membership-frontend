import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, ExternalLink, Phone, MessageCircle, CheckCircle2 } from 'lucide-react';

const FbIcon = (props: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={props.size ?? 26} height={props.size ?? 26} viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" /></svg>
);
const IgIcon = (props: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={props.size ?? 26} height={props.size ?? 26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
);

const CHANNEL_META: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  facebook:  { label: 'Facebook',  color: 'text-blue-600',   bg: 'bg-blue-100',   icon: <FbIcon size={26} /> },
  instagram: { label: 'Instagram', color: 'text-pink-600',   bg: 'bg-pink-100',   icon: <IgIcon size={26} /> },
  whatsapp:  { label: 'WhatsApp',  color: 'text-green-600',  bg: 'bg-green-100',  icon: <MessageCircle size={26} /> },
  tiktok:    { label: 'TikTok',    color: 'text-gray-800',   bg: 'bg-gray-100',   icon: <ExternalLink size={26} /> },
  x:         { label: 'X',         color: 'text-gray-900',   bg: 'bg-gray-100',   icon: <ExternalLink size={26} /> },
  telegram:  { label: 'Telegram',  color: 'text-sky-600',    bg: 'bg-sky-100',    icon: <Phone size={26} /> },
  linkedin:  { label: 'LinkedIn',  color: 'text-blue-700',   bg: 'bg-blue-100',   icon: <ExternalLink size={26} /> },
};

const DEFAULT_META = { label: 'Link', color: 'text-gray-600', bg: 'bg-gray-100', icon: <ExternalLink size={26} /> };

export default function SocialRedirectPage() {
  const { memberNo, channel } = useParams<{ memberNo: string; channel: string }>();
  const navigate = useNavigate();
  const [redirected, setRedirected] = useState(false);
  const [error, setError] = useState('');

  const meta = CHANNEL_META[channel?.toLowerCase() ?? ''] ?? DEFAULT_META;

  useEffect(() => {
    if (!memberNo || !channel) {
      navigate('/', { replace: true });
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/public/social-redirect/${encodeURIComponent(memberNo)}/${encodeURIComponent(channel)}`);
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          setError(body?.error ?? 'Link not found');
          return;
        }
        const json = await res.json();
        const url: string = json?.data?.url;
        if (!url) {
          setError('Link not found');
          return;
        }

        if (cancelled) return;

        // Small delay so the splash is visible before redirect
        setTimeout(() => {
          if (!cancelled) {
            setRedirected(true);
            window.location.replace(url);
          }
        }, 800);
      } catch {
        if (!cancelled) setError('Something went wrong. Please try again.');
      }
    })();

    return () => { cancelled = true; };
  }, [memberNo, channel, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-8 py-10 text-center w-full max-w-sm">
        {/* Channel icon */}
        <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl ${meta.bg} ${meta.color} mb-4`}>
          {meta.icon}
        </div>

        {error ? (
          <>
            <h1 className="text-xl font-bold text-gray-900">Unable to Redirect</h1>
            <p className="text-sm text-gray-500 mt-1 mb-4">{error}</p>
            <button
              onClick={() => navigate('/', { replace: true })}
              className="text-sm text-blue-600 hover:underline"
            >
              Go to Lai Lai Kopitiam
            </button>
          </>
        ) : redirected ? (
          <>
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-green-100 mb-3">
              <CheckCircle2 size={20} className="text-green-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Redirected!</h1>
            <p className="text-sm text-gray-500 mt-1 mb-2">
              You have been redirected to {meta.label}.
            </p>
            <p className="text-xs text-gray-400">You can close this tab now.</p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-gray-900">Opening {meta.label}</h1>
            <p className="text-sm text-gray-500 mt-1 mb-4">Redirecting you shortly&hellip;</p>
            <div className="flex items-center justify-center gap-2 text-gray-400">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-sm">Please wait</span>
            </div>
          </>
        )}

        {/* Branding */}
        <div className="mt-8 pt-4 border-t border-gray-100">
          <span className="text-xs text-gray-300">Powered by Lai Lai Kopitiam</span>
        </div>
      </div>
    </div>
  );
}
