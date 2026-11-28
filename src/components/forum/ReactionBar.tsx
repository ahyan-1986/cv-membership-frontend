import { useMutation, useQueryClient } from '@tanstack/react-query';
import { postsApi } from '@/api/posts';

const REACTIONS: { type: string; emoji: string; label: string }[] = [
  { type: 'like', emoji: '👍', label: 'Like' },
  { type: 'heart', emoji: '❤️', label: 'Heart' },
  { type: 'fire', emoji: '🔥', label: 'Fire' },
  { type: 'laugh', emoji: '😂', label: 'Laugh' },
  { type: 'wow', emoji: '😮', label: 'Wow' },
];

interface ReactionBarProps {
  postId: string;
  reactionSummary?: Record<string, number>;
  userReactions?: string[];
  postQueryKey: unknown[];
}

export default function ReactionBar({
  postId,
  reactionSummary = {},
  userReactions = [],
  postQueryKey,
}: ReactionBarProps) {
  const qc = useQueryClient();

  const react = useMutation({
    mutationFn: (type: string) => postsApi.react(postId, type),
    onSuccess: () => qc.invalidateQueries({ queryKey: postQueryKey }),
  });

  const remove = useMutation({
    mutationFn: (type: string) => postsApi.removeReaction(postId, type),
    onSuccess: () => qc.invalidateQueries({ queryKey: postQueryKey }),
  });

  const handleClick = (type: string) => {
    if (userReactions.includes(type)) {
      remove.mutate(type);
    } else {
      react.mutate(type);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {REACTIONS.map(({ type, emoji, label }) => {
        const count = reactionSummary[type] ?? 0;
        const active = userReactions.includes(type);
        return (
          <button
            key={type}
            title={label}
            onClick={() => handleClick(type)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all
              ${active
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-200 hover:bg-indigo-50'
              }`}
          >
            <span className="text-base leading-none">{emoji}</span>
            {count > 0 && <span>{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
