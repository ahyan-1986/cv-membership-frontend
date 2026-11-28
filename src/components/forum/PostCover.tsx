/**
 * PostCover — shows the uploaded cover image, or a deterministic colorful
 * gradient derived from the post ID (same post → same colours, always).
 */

const GRADIENTS = [
  'from-violet-500 via-purple-500 to-indigo-500',
  'from-pink-500 via-rose-400 to-orange-400',
  'from-cyan-400 via-sky-500 to-blue-600',
  'from-emerald-400 via-teal-500 to-cyan-600',
  'from-amber-400 via-orange-500 to-red-500',
  'from-fuchsia-500 via-pink-500 to-rose-500',
  'from-lime-400 via-green-500 to-emerald-600',
  'from-blue-500 via-indigo-500 to-violet-600',
  'from-rose-400 via-fuchsia-500 to-purple-600',
  'from-teal-400 via-cyan-500 to-sky-500',
  'from-orange-400 via-amber-500 to-yellow-400',
  'from-indigo-400 via-blue-500 to-cyan-500',
];

/** Pick a gradient index deterministically from a UUID-like string. */
function gradientIndex(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash % GRADIENTS.length;
}

interface PostCoverProps {
  id: string;
  title: string;
  coverImageUrl?: string;
  className?: string;
}

export default function PostCover({ id, title, coverImageUrl, className = '' }: PostCoverProps) {
  if (coverImageUrl) {
    return (
      <div className={`aspect-video w-full overflow-hidden ${className}`}>
        <img src={coverImageUrl} alt={title} className="w-full h-full object-cover" />
      </div>
    );
  }

  const gradient = GRADIENTS[gradientIndex(id)];
  // Show the post title centred on the gradient for a nice visual
  return (
    <div className={`aspect-video w-full overflow-hidden flex items-center justify-center bg-gradient-to-br ${gradient} ${className}`}>
      <p className="text-white/90 font-semibold text-sm px-4 text-center line-clamp-3 drop-shadow">
        {title}
      </p>
    </div>
  );
}
