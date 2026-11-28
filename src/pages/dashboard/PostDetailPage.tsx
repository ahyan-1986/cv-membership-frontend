import { useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Pin,
  Lock,
  Unlock,
  EyeOff,
  Eye,
  Trash2,
  Pencil,
  Send,
  X,
  Image as ImageIcon,
  Reply,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import { postsApi, type PostComment } from '@/api/posts';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import RichTextEditor from '@/components/editor/RichTextEditor';
import ReactionBar from '@/components/forum/ReactionBar';
import PostCover from '@/components/forum/PostCover';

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

function Avatar({ name, avatar }: { name?: string; avatar?: string }) {
  if (avatar) {
    return <img src={avatar} alt={name} className="w-9 h-9 rounded-full object-cover" />;
  }
  const initials = (name ?? 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-sm font-semibold shrink-0">
      {initials}
    </div>
  );
}

/** Renders text with @mentions highlighted in indigo. */
function CommentText({ text }: { text: string }) {
  const parts = text.split(/(@\S+)/g);
  return (
    <p className="text-sm text-gray-700 whitespace-pre-wrap">
      {parts.map((part, i) =>
        part.startsWith('@') ? (
          <span key={i} className="text-indigo-600 font-medium">{part}</span>
        ) : (
          part
        )
      )}
    </p>
  );
}

/** Compress an image File to JPEG with max dimension 1600px and quality 0.82. */
async function compressImage(file: File, maxPx = 1600, quality = 0.82): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxPx || height > maxPx) {
        if (width >= height) { height = Math.round((height / width) * maxPx); width = maxPx; }
        else { width = Math.round((width / height) * maxPx); height = maxPx; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { reject(new Error('Failed to compress image')); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        quality,
      );
    };
    img.onerror = reject;
    img.src = url;
  });
}

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { activeMemberRole } = useProject();
  const { user } = useAuth();
  const qc = useQueryClient();

  const canModerate =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'moderator' ||
    activeMemberRole === 'admin';
  const canDelete = activeMemberRole === 'project_admin';

  const postQKey = ['post', id];
  const commentsQKey = ['post-comments', id];

  // ─── Post query ───────────────────────────────────────────────────────────
  const { data: postData, isLoading: postLoading } = useQuery({
    queryKey: postQKey,
    enabled: !!id,
    queryFn: () => postsApi.getById(id!),
    select: (res: any) => res.data?.data,
    staleTime: 0,
  });

  const post = postData;

  // ─── Comments query ────────────────────────────────────────────────────────
  const { data: commentsData } = useQuery({
    queryKey: commentsQKey,
    enabled: !!id,
    queryFn: () => postsApi.listComments(id!, { size: 100 }),
    select: (res: any) => (res.data?.data ?? []) as PostComment[],
    staleTime: 0,
  });

  const comments = commentsData ?? [];

  // ─── Mutations ─────────────────────────────────────────────────────────────
  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: postQKey });
    qc.invalidateQueries({ queryKey: commentsQKey });
  };

  const toggleHide = useMutation({ mutationFn: () => postsApi.toggleHide(id!), onSuccess: () => qc.invalidateQueries({ queryKey: postQKey }) });
  const togglePin = useMutation({ mutationFn: () => postsApi.togglePin(id!), onSuccess: () => qc.invalidateQueries({ queryKey: postQKey }) });
  const toggleLock = useMutation({ mutationFn: () => postsApi.toggleLock(id!), onSuccess: () => qc.invalidateQueries({ queryKey: postQKey }) });
  const deletePost = useMutation({
    mutationFn: () => postsApi.delete(id!),
    onSuccess: () => navigate('/dashboard/posts'),
  });

  // Edit post
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editTagInput, setEditTagInput] = useState('');
  const coverRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    if (!post) return;
    setEditTitle(post.title);
    setEditContent(post.content);
    setEditTags(post.tags ?? []);
    setEditing(true);
  };

  const saveEdit = useMutation({
    mutationFn: () =>
      postsApi.update(id!, { title: editTitle, content: editContent, tags: editTags }),
    onSuccess: () => {
      setEditing(false);
      qc.invalidateQueries({ queryKey: postQKey });
    },
  });

  const uploadCover = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file);
      return postsApi.uploadCoverImage(id!, compressed);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: postQKey }),
  });

  // Comment input
  const [commentText, setCommentText] = useState('');
  const [replyTarget, setReplyTarget] = useState<string | null>(null); // author name
  const commentInputRef = useRef<HTMLInputElement>(null);

  const startReply = useCallback((authorName: string) => {
    const prefix = `@${authorName} `;
    setReplyTarget(authorName);
    setCommentText(prefix);
    setTimeout(() => {
      commentInputRef.current?.focus();
      const len = prefix.length;
      commentInputRef.current?.setSelectionRange(len, len);
    }, 50);
  }, []);

  const clearReply = () => {
    setReplyTarget(null);
    setCommentText((t) => t.replace(/^@\S+ /, ''));
  };

  const addComment = useMutation({
    mutationFn: () => postsApi.addComment(id!, commentText.trim()),
    onSuccess: () => {
      setCommentText('');
      setReplyTarget(null);
      invalidateAll();
    },
  });

  // Edit comment
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState('');

  const saveComment = useMutation({
    mutationFn: ({ cid, text }: { cid: string; text: string }) =>
      postsApi.updateComment(id!, cid, text),
    onSuccess: () => {
      setEditingComment(null);
      qc.invalidateQueries({ queryKey: commentsQKey });
    },
  });

  const deleteComment = useMutation({
    mutationFn: (cid: string) => postsApi.deleteComment(id!, cid),
    onSuccess: () => invalidateAll(),
  });

  const hideComment = useMutation({
    mutationFn: (cid: string) => postsApi.hideComment(id!, cid),
    onSuccess: () => qc.invalidateQueries({ queryKey: commentsQKey }),
  });

  const handleEditTagKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && editTagInput.trim()) {
      e.preventDefault();
      const tag = editTagInput.trim().replace(/^#/, '');
      if (tag && !editTags.includes(tag)) {
        setEditTags((t) => [...t, tag]);
      }
      setEditTagInput('');
    }
  };

  if (postLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="h-8 w-48 bg-gray-100 rounded animate-pulse mb-4" />
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500">Post not found.</p>
        <button onClick={() => navigate('/dashboard/posts')} className="mt-4 text-indigo-600 hover:underline text-sm">
          Back to forum
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Back */}
      <button
        onClick={() => navigate('/dashboard/posts')}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-indigo-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Posts
      </button>

      {/* Cover image */}
      {!editing && (
        <PostCover
          id={post.id}
          title={post.title}
          coverImageUrl={post.coverImageUrl}
          className="rounded-2xl"
        />
      )}

      {/* Post body */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        {editing ? (
          // ── Edit form ──────────────────────────────────────────────────
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Content</label>
              <RichTextEditor content={editContent} onChange={setEditContent} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Tags</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {editTags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-600">
                    #{t}
                    <button type="button" onClick={() => setEditTags((prev) => prev.filter((x) => x !== t))}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <Input
                placeholder="Add tag + Enter"
                value={editTagInput}
                onChange={(e) => setEditTagInput(e.target.value)}
                onKeyDown={handleEditTagKey}
              />
            </div>
            {/* Cover upload in edit mode */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Replace Cover Image</label>
              <Button variant="secondary" type="button" onClick={() => coverRef.current?.click()}>
                <ImageIcon className="w-4 h-4 mr-1.5" /> Choose image
              </Button>
              <input
                ref={coverRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadCover.mutate(f);
                }}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={() => saveEdit.mutate()} disabled={saveEdit.isPending}>
                {saveEdit.isPending ? 'Saving...' : 'Save'}
              </Button>
              <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          // ── View mode ──────────────────────────────────────────────────
          <>
            {/* Status badges */}
            <div className="flex flex-wrap gap-2 mb-3">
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
              <div className="flex flex-wrap gap-1.5 mb-3">
                {post.tags.map((tag: string) => (
                  <span key={tag} className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-600 font-medium">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <h1 className="text-2xl font-bold text-gray-900 mb-3">{post.title}</h1>

            {/* Author row */}
            <div className="flex items-center gap-3 mb-5">
              <Avatar name={post.authorName} avatar={post.authorAvatar} />
              <div>
                <p className="text-sm font-medium text-gray-800">{post.authorName ?? 'Unknown'}</p>
                <p className="text-xs text-gray-400">{formatRelative(post.createdAt)}</p>
              </div>
              {/* Admin action bar */}
              {canModerate && (
                <div className="ml-auto flex items-center gap-1">
                  <button title="Edit post" onClick={startEdit} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button title={post.isPinned ? 'Unpin' : 'Pin'} onClick={() => togglePin.mutate()} className="p-2 rounded-lg hover:bg-amber-50 text-gray-400 hover:text-amber-600 transition-colors">
                    <Pin className="w-4 h-4" />
                  </button>
                  <button title={post.isLocked ? 'Unlock' : 'Lock'} onClick={() => toggleLock.mutate()} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                    {post.isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </button>
                  <button title={post.status === 'hidden' ? 'Show' : 'Hide'} onClick={() => toggleHide.mutate()} className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                    {post.status === 'hidden' ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  {canDelete && (
                    <button
                      title="Delete post"
                      onClick={() => { if (window.confirm('Delete this post?')) deletePost.mutate(); }}
                      className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Rich text content */}
            <div
              className="prose prose-sm max-w-none text-gray-800"
              dangerouslySetInnerHTML={{ __html: post.content }}
            />
          </>
        )}
      </div>

      {/* Reactions */}
      {!editing && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Reactions</p>
          <ReactionBar
            postId={post.id}
            reactionSummary={post.reactionSummary}
            userReactions={post.userReactions}
            postQueryKey={postQKey}
          />
        </div>
      )}

      {/* Comments */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <p className="text-sm font-semibold text-gray-800">
          {comments.length} Comment{comments.length !== 1 ? 's' : ''}
        </p>

        {/* Comment list */}
        {comments.map((c) => {
          const isOwn = c.authorId === user?.id;
          const canEditThis = isOwn || canModerate;
          const canDeleteThis = isOwn || canModerate;
          return (
            <div
              key={c.id}
              className={`flex gap-3 ${c.isHidden ? 'opacity-50' : ''}`}
            >
              <Avatar name={c.authorName} avatar={c.authorAvatar} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-medium text-gray-800">{c.authorName ?? 'Unknown'}</span>
                  <span className="text-xs text-gray-400">{formatRelative(c.createdAt)}</span>
                  {c.isHidden && (
                    <span className="text-xs text-red-400 font-medium">(hidden)</span>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    {!post.isLocked && editingComment !== c.id && (
                      <button
                        title="Reply"
                        onClick={() => startReply(c.authorName ?? 'Unknown')}
                        className="p-1 rounded hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 transition-colors"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canEditThis && editingComment !== c.id && (
                      <button
                        onClick={() => { setEditingComment(c.id); setEditCommentText(c.content); }}
                        className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canModerate && (
                      <button
                        onClick={() => hideComment.mutate(c.id)}
                        className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                        title={c.isHidden ? 'Unhide' : 'Hide'}
                      >
                        {c.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {canDeleteThis && (
                      <button
                        onClick={() => { if (window.confirm('Delete comment?')) deleteComment.mutate(c.id); }}
                        className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {editingComment === c.id ? (
                  <div className="flex gap-2 mt-1">
                    <input
                      className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      value={editCommentText}
                      onChange={(e) => setEditCommentText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          saveComment.mutate({ cid: c.id, text: editCommentText });
                        }
                        if (e.key === 'Escape') setEditingComment(null);
                      }}
                      autoFocus
                    />
                    <Button
                      onClick={() => saveComment.mutate({ cid: c.id, text: editCommentText })}
                      disabled={saveComment.isPending}
                    >
                      Save
                    </Button>
                    <Button variant="secondary" onClick={() => setEditingComment(null)}>Cancel</Button>
                  </div>
                ) : (
                  <CommentText text={c.content} />
                )}
              </div>
            </div>
          );
        })}

        {/* New comment input */}
        {!post.isLocked && (
          <div className="flex gap-3 pt-2 border-t border-gray-50">
            <Avatar name={user ? `${(user as any).firstName ?? ''} ${(user as any).lastName ?? ''}`.trim() : undefined} />
            <div className="flex-1 flex flex-col gap-1.5">
              {replyTarget && (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-indigo-50 rounded-lg text-xs text-indigo-600 w-fit">
                  <Reply className="w-3 h-3" />
                  Replying to <span className="font-medium">@{replyTarget}</span>
                  <button onClick={clearReply} className="ml-1 hover:text-indigo-900">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  ref={commentInputRef}
                  className="flex-1 text-sm border border-gray-200 rounded-xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="Write a comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && commentText.trim()) {
                      e.preventDefault();
                      addComment.mutate();
                    }
                  }}
                />
                <button
                  onClick={() => commentText.trim() && addComment.mutate()}
                  disabled={!commentText.trim() || addComment.isPending}
                  className="p-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
        {post.isLocked && (
          <p className="text-sm text-gray-400 text-center pt-2 border-t border-gray-50">
            <Lock className="w-3.5 h-3.5 inline mr-1" />
            This post is locked. No new comments allowed.
          </p>
        )}
      </div>
    </div>
  );
}
