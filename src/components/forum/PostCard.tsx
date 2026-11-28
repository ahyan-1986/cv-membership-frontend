import { type Post } from '@/api/posts';
import { postsApi } from '@/api/posts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/contexts/ProjectContext';
import { useNavigate } from 'react-router-dom';
import PostCover from '@/components/forum/PostCover';
import {
  Pin,
  Lock,
  EyeOff,
  Trash2,
  MessageSquare,
  Eye,
  ThumbsUp,
} from 'lucide-react';

interface PostCardProps {
  post: Post;
  queryKey?: unknown[];
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function Initials({ name, avatar }: { name?: string; avatar?: string }) {
  if (avatar) {
    return <img src={avatar} alt={name} className="w-8 h-8 rounded-full object-cover" />;
  }
  const initials = (name ?? 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-semibold">
      {initials}
    </div>
  );
}

export default function PostCard({ post, queryKey }: PostCardProps) {
  const { activeMemberRole } = useProject();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const canModerate =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'moderator' ||
    activeMemberRole === 'admin';
  const canDelete = activeMemberRole === 'project_admin';

  const invalidate = () => {
    if (queryKey) qc.invalidateQueries({ queryKey });
  };

  const hide = useMutation({ mutationFn: () => postsApi.toggleHide(post.id), onSuccess: invalidate });
  const pin = useMutation({ mutationFn: () => postsApi.togglePin(post.id), onSuccess: invalidate });
  const del = useMutation({
    mutationFn: () => postsApi.delete(post.id),
    onSuccess: invalidate,
  });

  return (
    <div
      className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer overflow-hidden"
      onClick={() => navigate(`/dashboard/posts/${post.id}`)}
    >
      <PostCover id={post.id} title={post.title} coverImageUrl={post.coverImageUrl} />
      <div className="p-4">
        {/* Status badges */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          {post.isPinned && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
              <Pin className="w-3 h-3" /> Pinned
            </span>
          )}
          {post.isLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
              <Lock className="w-3 h-3" /> Locked
            </span>
          )}
          {post.status === 'hidden' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-600">
              <EyeOff className="w-3 h-3" /> Hidden
            </span>
          )}
        </div>

        {/* Tags */}
        {post.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-600 font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Title */}
        <h3 className="text-base font-semibold text-gray-900 mb-2 line-clamp-2">{post.title}</h3>

        {/* Author + time */}
        <div className="flex items-center gap-2 mb-3">
          <Initials name={post.authorName} avatar={post.authorAvatar} />
          <span className="text-sm text-gray-600">{post.authorName ?? 'Unknown'}</span>
          <span className="text-xs text-gray-400 ml-auto">{formatRelative(post.createdAt)}</span>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 text-xs text-gray-500 border-t border-gray-50 pt-2">
          <span className="flex items-center gap-1">
            <ThumbsUp className="w-3.5 h-3.5" /> {post.likeCount}
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5" /> {post.commentCount}
          </span>
          <span className="flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" /> {post.viewCount}
          </span>

          {canModerate && (
            <div
              className="ml-auto flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                title={post.isPinned ? 'Unpin' : 'Pin'}
                onClick={() => pin.mutate()}
                className="p-1 rounded hover:bg-amber-50 text-gray-400 hover:text-amber-600 transition-colors"
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
              <button
                title={post.status === 'hidden' ? 'Show' : 'Hide'}
                onClick={() => hide.mutate()}
                className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              {canDelete && (
                <button
                  title="Delete"
                  onClick={() => {
                    if (window.confirm('Delete this post?')) del.mutate();
                  }}
                  className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
