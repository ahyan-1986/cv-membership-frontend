import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  X,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { postsApi } from '@/api/posts';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import RichTextEditor from '@/components/editor/RichTextEditor';
import PostCard from '@/components/forum/PostCard';

const PAGE_SIZE = 12;

type SortMode = 'recent' | 'trending';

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

type CreateForm = {
  title: string;
  content: string;
  tags: string[];
  tagInput: string;
  coverFile: File | null;
};

const EMPTY_FORM: CreateForm = {
  title: '',
  content: '',
  tags: [],
  tagInput: '',
  coverFile: null,
};

export default function ForumPage() {
  const { activeProject, activeMemberRole } = useProject();
  const qc = useQueryClient();

  const canWrite =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'moderator' ||
    activeMemberRole === 'admin';

  const [sort, setSort] = useState<SortMode>('recent');
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM);
  const coverRef = useRef<HTMLInputElement>(null);

  const qKey = ['posts', activeProject?.id, sort, search, tagFilter, page];

  const { data, isLoading } = useQuery({
    queryKey: qKey,
    enabled: !!activeProject?.id,
    queryFn: () =>
      postsApi.feed({
        sort,
        search: search || undefined,
        tags: tagFilter || undefined,
        page,
        size: PAGE_SIZE,
      }),
    staleTime: 0,
    gcTime: 0,
    // Backend PagedResponse: { data: Post[], totalItems, totalPages, page, pageSize }
    select: (res: any) => ({
      posts: (res.data?.data ?? []) as any[],
      total: (res.data?.totalItems ?? 0) as number,
      totalPages: (res.data?.totalPages ?? 1) as number,
    }),
  });

  const posts = data?.posts ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const createMutation = useMutation({
    mutationFn: async () => {
      const res: any = await postsApi.create({
        title: form.title,
        content: form.content,
        tags: form.tags,
      });
      const newId = res.data?.data?.id;
      if (newId && form.coverFile) {
        const compressed = await compressImage(form.coverFile);
        await postsApi.uploadCoverImage(newId, compressed);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['posts', activeProject?.id] });
      setShowModal(false);
      setForm(EMPTY_FORM);
    },
    onError: (err: any) => {
      alert(err?.response?.data?.error ?? 'Failed to create post. Please try again.');
    },
  });

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && form.tagInput.trim()) {
      e.preventDefault();
      const tag = form.tagInput.trim().replace(/^#/, '');
      if (tag && !form.tags.includes(tag)) {
        setForm((f) => ({ ...f, tags: [...f.tags, tag], tagInput: '' }));
      } else {
        setForm((f) => ({ ...f, tagInput: '' }));
      }
    }
  };

  const removeTag = (tag: string) =>
    setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));

  if (!activeProject) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        Select a project to view the forum.
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-50 rounded-xl">
            <MessageSquare className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Posts</h1>
            <p className="text-sm text-gray-500">{total} post{total !== 1 ? 's' : ''}</p>
          </div>
        </div>
        {canWrite && (
          <Button onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4 mr-1.5" /> New Post
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        {/* Sort tabs */}
        <div className="flex bg-gray-100 rounded-xl p-1">
          {(['recent', 'trending'] as SortMode[]).map((s) => (
            <button
              key={s}
              onClick={() => { setSort(s); setPage(1); }}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                sort === s ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        {/* Search */}
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            className="pl-9"
            placeholder="Search posts..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        {/* Tag filter */}
        <Input
          className="w-36"
          placeholder="#tag"
          value={tagFilter}
          onChange={(e) => { setTagFilter(e.target.value.replace(/^#/, '')); setPage(1); }}
        />
      </div>

      {/* Posts grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No posts found.</p>
            {canWrite && (
              <button
                onClick={() => setShowModal(true)}
                className="mt-3 text-sm text-indigo-600 hover:underline"
              >
                Create the first post
              </button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {posts.map((post: any) => (
            <PostCard key={post.id} post={post} queryKey={qKey} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="p-2 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="p-2 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create Post Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto py-8 px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">Create Post</h2>
              <button
                onClick={() => { setShowModal(false); setForm(EMPTY_FORM); }}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
                <Input
                  placeholder="Post title..."
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>

              {/* Content */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Content</label>
                <RichTextEditor
                  content={form.content}
                  onChange={(html) => setForm((f) => ({ ...f, content: html }))}
                  placeholder="Write your post..."
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Tags</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {form.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-600"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="hover:text-indigo-900"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <Input
                  placeholder="Add tag and press Enter..."
                  value={form.tagInput}
                  onChange={(e) => setForm((f) => ({ ...f, tagInput: e.target.value }))}
                  onKeyDown={handleTagKeyDown}
                />
              </div>

              {/* Cover image */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Cover Image (optional)</label>
                {form.coverFile ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={URL.createObjectURL(form.coverFile)}
                      alt="cover preview"
                      className="w-24 h-14 object-cover rounded-lg"
                    />
                    <span className="text-sm text-gray-600 flex-1 truncate">{form.coverFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, coverFile: null }))}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => coverRef.current?.click()}
                  >
                    Choose image
                  </Button>
                )}
                <input
                  ref={coverRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const compressed = await compressImage(f);
                    setForm((prev) => ({ ...prev, coverFile: compressed }));
                    // reset so the same file can be re-selected
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
              <Button
                variant="secondary"
                onClick={() => { setShowModal(false); setForm(EMPTY_FORM); }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!form.title.trim() || !form.content || createMutation.isPending}
              >
                {createMutation.isPending ? 'Publishing...' : 'Publish'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
