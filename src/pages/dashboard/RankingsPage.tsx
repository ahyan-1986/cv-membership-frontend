import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus, Pencil, Trash2, Star, CheckCircle2, GripVertical, ImagePlus, X,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { membersApi } from '@/api/members';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import type { MemberRanking, RankingOrderItem } from '@/types';

// Compress and resize an image file using Canvas before upload.
// Target: max 1280×854 (credit-card ratio friendly), JPEG 82% quality.
function compressImage(file: File, maxW = 1280, maxH = 854, quality = 0.82): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxW || height > maxH) {
        const ratio = Math.min(maxW / width, maxH / height);
        width  = Math.round(width  * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width  = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(file); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        quality,
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
    img.src = url;
  });
}

type FormState = {
  id?: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  cardBgColor: string;
  cardBgImageUrl: string;
  cardFontColor: string;
};

const EMPTY_FORM: FormState = { code: '', name: '', description: '', icon: '', cardBgColor: '', cardBgImageUrl: '', cardFontColor: '' };

const ICON_OPTIONS = [
  '🥇', '🥈', '🥉', '🏆', '👑', '💎', '⭐', '🌟', '✨', '🔥',
  '💫', '🎖️', '🎯', '🚀', '🌈', '🦁', '🦅', '💡', '🎪', '🏅',
];

const CARD_COLORS = [
  { name: 'Bronze',       hex: '#cd7f32' },
  { name: 'Silver',       hex: '#c0c0c0' },
  { name: 'Gold',         hex: '#ffd700' },
  { name: 'Diamond',      hex: '#b9f2ff' },
  { name: 'Platinum',     hex: '#e5e4e2' },
  { name: 'Sapphire',     hex: '#1a56db' },
  { name: 'Royal Purple', hex: '#6b21a8' },
  { name: 'Midnight',     hex: '#0a0a0a' },
  { name: 'Rose Gold',    hex: '#b76e79' },
  { name: 'Emerald',      hex: '#059669' },
  { name: 'Ruby',         hex: '#dc2626' },
  { name: 'Navy',         hex: '#1e3a5f' },
];

function autoFontColor(hex: string): string {
  if (!hex) return '#ffffff';
  const h = hex.replace('#', '');
  if (h.length < 6) return '#ffffff';
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 128 ? '#1a1a1a' : '#ffffff';
}

// ─── Card Preview ─────────────────────────────────────────────────────────────
function CardPreview({ form }: { form: FormState }) {
  const fontColor = form.cardFontColor || autoFontColor(form.cardBgColor);
  const hasBg = !!form.cardBgColor || !!form.cardBgImageUrl;
  return (
    <div
      className="relative rounded-xl overflow-hidden h-24 w-full border border-white/20 shadow-md"
      style={{
        background: form.cardBgImageUrl
          ? `url(${form.cardBgImageUrl}) center/cover no-repeat`
          : form.cardBgColor
          ? form.cardBgColor
          : 'linear-gradient(135deg, #3b5bdb 0%, #6c47ff 100%)',
      }}
    >
      {form.cardBgImageUrl && <div className="absolute inset-0 bg-black/20" />}
      <div className="absolute inset-0 p-3 flex flex-col justify-between">
        <p
          className="text-[9px] font-semibold uppercase tracking-widest opacity-70"
          style={{ color: hasBg ? fontColor : '#ffffff' }}
        >
          {form.code || 'CODE'}
        </p>
        <div className="flex items-center gap-2">
          {form.icon && <span className="text-2xl leading-none drop-shadow">{form.icon}</span>}
          <p className="font-bold text-sm drop-shadow" style={{ color: hasBg ? fontColor : '#ffffff' }}>
            {form.name || 'Ranking Name'}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Sortable card ────────────────────────────────────────────────────────────
function SortableRankingCard({
  ranking,
  canManage,
  onEdit,
  onDelete,
  onSetDefault,
}: {
  ranking: MemberRanking;
  canManage: boolean;
  onEdit: (r: MemberRanking) => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: ranking.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const bgColor = ranking.cardBgColor || '#eef2ff';
  const fontColor = ranking.cardFontColor || autoFontColor(bgColor);

  return (
    <div ref={setNodeRef} style={style}>
      <Card hover>
        <CardContent className="pt-5">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              {canManage && (
                <button
                  {...attributes}
                  {...listeners}
                  className="text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing touch-none"
                  title="Drag to reorder"
                >
                  <GripVertical size={16} />
                </button>
              )}
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-lg overflow-hidden"
                style={{
                  background: ranking.cardBgImageUrl
                    ? `url(${ranking.cardBgImageUrl}) center/cover`
                    : bgColor,
                }}
              >
                {ranking.icon
                  ? <span style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.4))' }}>{ranking.icon}</span>
                  : <Star size={18} style={{ color: fontColor }} />
                }
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-gray-900 text-sm">{ranking.name}</p>
                  {ranking.isDefault && <Badge variant="info">Default</Badge>}
                </div>
                <p className="text-xs text-gray-400 font-mono">{ranking.code}</p>
              </div>
            </div>
            <span className="text-xs text-gray-300 font-mono">#{ranking.priority}</span>
          </div>
          {ranking.description && (
            <p className="text-xs text-gray-500 mb-3 pl-6">{ranking.description}</p>
          )}
          {canManage && (
            <div className="flex items-center gap-1 mt-2 pl-6">
              <button
                onClick={() => onSetDefault(ranking.id)}
                className="p-1.5 rounded-lg hover:bg-emerald-50 text-gray-400 hover:text-emerald-500 transition-colors cursor-pointer"
                title="Set as default"
              >
                <CheckCircle2 size={15} />
              </button>
              <button
                onClick={() => onEdit(ranking)}
                className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-[#3b5bdb] transition-colors cursor-pointer"
              >
                <Pencil size={15} />
              </button>
              <button
                onClick={() => onDelete(ranking.id)}
                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function RankingsPage() {
  const { activeProject, activeMemberRole } = useProject();
  const canManage = activeMemberRole === 'project_admin';
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [customColor, setCustomColor] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Local ordered list for optimistic drag-and-drop
  const [localRankings, setLocalRankings] = useState<MemberRanking[] | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const { data, isLoading } = useQuery({
    queryKey: ['rankings', activeProject?.id],
    queryFn: () => membersApi.getRankings(activeProject!.id),
    enabled: !!activeProject,
    select: (res) => {
      const list: MemberRanking[] = res?.data?.data ?? [];
      return list.slice().sort((a, b) => a.priority - b.priority);
    },
  });

  const rankings: MemberRanking[] = localRankings ?? data ?? [];

  const saveMutation = useMutation({
    mutationFn: (body: FormState) => membersApi.saveRanking(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rankings', activeProject?.id] });
      setLocalRankings(null);
      setShowForm(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
  });

  const bgImageMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      membersApi.uploadRankingBgImage(id, file),
    onSuccess: (res) => {
      const url = res.data?.data?.cardBgImageUrl ?? '';
      setForm((f) => ({ ...f, cardBgImageUrl: url }));
      queryClient.invalidateQueries({ queryKey: ['rankings', activeProject?.id] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => membersApi.deleteRanking(id),
    onSuccess: () => {
      setLocalRankings(null);
      queryClient.invalidateQueries({ queryKey: ['rankings', activeProject?.id] });
    },
  });

  const defaultMutation = useMutation({
    mutationFn: (id: string) => membersApi.updateDefaultRanking(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rankings', activeProject?.id] }),
  });

  const reorderMutation = useMutation({
    mutationFn: (items: RankingOrderItem[]) => membersApi.reorderRankings(items),
    onSuccess: () => {
      setLocalRankings(null);
      queryClient.invalidateQueries({ queryKey: ['rankings', activeProject?.id] });
    },
    onError: () => setLocalRankings(null),
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = rankings.findIndex((r) => r.id === active.id);
    const newIndex = rankings.findIndex((r) => r.id === over.id);
    const reordered = arrayMove(rankings, oldIndex, newIndex);
    const updated = reordered.map((r, i) => ({ ...r, priority: i }));
    setLocalRankings(updated);
    reorderMutation.mutate(updated.map((r) => ({ id: r.id, priority: r.priority })));
  };

  const handleSave = () => {
    if (!form.code || !form.name) return;
    saveMutation.mutate(editing ? { ...form, id: editing.id } : form);
  };

  const startEdit = (r: MemberRanking) => {
    const state: FormState = {
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      icon: r.icon ?? '',
      cardBgColor: r.cardBgColor ?? '',
      cardBgImageUrl: r.cardBgImageUrl ?? '',
      cardFontColor: r.cardFontColor ?? '',
    };
    setEditing(state);
    setForm(state);
    setCustomColor('');
    setShowForm(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing?.id) return;
    e.target.value = '';
    try {
      const compressed = await compressImage(file);
      bgImageMutation.mutate({ id: editing.id, file: compressed });
    } catch {
      bgImageMutation.mutate({ id: editing.id, file });
    }
  };

  const selectColor = (hex: string) => {
    setForm((f) => ({ ...f, cardBgColor: hex }));
    setCustomColor('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Member Rankings</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Define and order membership tiers for{' '}
            <span className="font-medium text-gray-700">{activeProject?.name ?? 'your association'}</span>
          </p>
        </div>
        {activeProject && canManage && (
          <Button onClick={() => { setShowForm(true); setEditing(null); setForm(EMPTY_FORM); setCustomColor(''); }}>
            <Plus size={16} /> Add Ranking
          </Button>
        )}
      </div>

      {!activeProject && (
        <Card className="p-8 text-center">
          <p className="text-gray-500">Select an association to manage rankings.</p>
        </Card>
      )}

      {/* Form */}
      {showForm && activeProject && canManage && (
        <Card className="border-[#3b5bdb]/20">
          <CardHeader>
            <h3 className="font-bold text-gray-900">{editing ? 'Edit Ranking' : 'New Ranking'}</h3>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              {/* Basic fields */}
              <Input
                label="Code"
                placeholder="e.g. GOLD"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
              <Input
                label="Name"
                placeholder="e.g. Gold Member"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Description"
                  placeholder="Optional description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              {/* Icon picker */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Icon</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, icon: '' })}
                    className={`w-9 h-9 rounded-lg border text-sm flex items-center justify-center transition-colors ${
                      form.icon === ''
                        ? 'border-[#3b5bdb] bg-indigo-50 ring-1 ring-[#3b5bdb]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    title="No icon"
                  >
                    <Star size={14} className="text-gray-400" />
                  </button>
                  {ICON_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setForm({ ...form, icon: emoji })}
                      className={`w-9 h-9 rounded-lg border text-lg flex items-center justify-center transition-colors ${
                        form.icon === emoji
                          ? 'border-[#3b5bdb] bg-indigo-50 ring-1 ring-[#3b5bdb]'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Card background color */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Card Background Color
                  <span className="ml-1 text-xs font-normal text-gray-400">— font color adapts automatically</span>
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {/* Clear */}
                  <button
                    type="button"
                    onClick={() => selectColor('')}
                    title="Default (app theme)"
                    className={`w-9 h-9 rounded-lg border-2 flex items-center justify-center transition-colors ${
                      form.cardBgColor === '' ? 'border-[#3b5bdb] ring-1 ring-[#3b5bdb]' : 'border-gray-200 hover:border-gray-300'
                    } bg-gradient-to-br from-indigo-400 to-purple-500`}
                  >
                    <X size={11} className="text-white" />
                  </button>
                  {CARD_COLORS.map(({ name, hex }) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => selectColor(hex)}
                      title={name}
                      className={`w-9 h-9 rounded-lg border-2 transition-all ${
                        form.cardBgColor === hex
                          ? 'border-[#3b5bdb] ring-2 ring-[#3b5bdb] ring-offset-1 scale-110'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  {/* Custom hex */}
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={customColor || form.cardBgColor || '#3b5bdb'}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setForm((f) => ({ ...f, cardBgColor: e.target.value }));
                      }}
                      className="w-9 h-9 rounded-lg border border-gray-200 cursor-pointer p-0.5"
                      title="Custom color"
                    />
                    <span className="text-xs text-gray-400 font-mono">Custom</span>
                  </div>
                </div>
                {/* Font color override */}
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs text-gray-500">Font color:</span>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, cardFontColor: '' }))}
                    className={`px-2 py-0.5 rounded text-xs border transition-colors ${
                      form.cardFontColor === '' ? 'bg-indigo-50 border-[#3b5bdb] text-[#3b5bdb]' : 'border-gray-200 text-gray-500'
                    }`}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, cardFontColor: '#ffffff' }))}
                    className={`px-2 py-0.5 rounded text-xs border transition-colors ${
                      form.cardFontColor === '#ffffff' ? 'bg-gray-800 border-gray-800 text-white' : 'border-gray-200 text-gray-500'
                    }`}
                  >
                    White
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, cardFontColor: '#1a1a1a' }))}
                    className={`px-2 py-0.5 rounded text-xs border transition-colors ${
                      form.cardFontColor === '#1a1a1a' ? 'bg-gray-900 border-gray-900 text-white' : 'border-gray-200 text-gray-500'
                    }`}
                  >
                    Dark
                  </button>
                </div>
              </div>

              {/* Background image */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Card Background Image</label>
                <p className="text-xs text-gray-400 mb-2">
                  Recommended: 1200 × 480 px (2.5:1), max 2 MB. Image overrides the color above.
                  {!editing && (
                    <span className="ml-1 text-amber-500 font-medium">Save the ranking first to upload an image.</span>
                  )}
                </p>
                {editing && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={bgImageMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                      <ImagePlus size={15} />
                      {bgImageMutation.isPending ? 'Uploading…' : 'Upload Image'}
                    </button>
                    {form.cardBgImageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, cardBgImageUrl: '' }))}
                        className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-500 transition-colors"
                      >
                        <X size={12} /> Remove
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                )}
              </div>

              {/* Live preview */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Card Preview</label>
                <CardPreview form={form} />
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleSave} loading={saveMutation.isPending}>
                {editing ? 'Update' : 'Create'}
              </Button>
              <Button variant="ghost" onClick={() => { setShowForm(false); setEditing(null); }}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Drag hint */}
      {canManage && rankings.length > 1 && (
        <p className="text-xs text-gray-400 flex items-center gap-1.5">
          <GripVertical size={13} />
          Drag cards to reorder — higher position = higher rank
        </p>
      )}

      {/* Rankings list */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : rankings.length === 0 ? (
        <Card className="p-10 text-center">
          <Star size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="font-semibold text-gray-500">No rankings yet</p>
          <p className="text-sm text-gray-400 mt-1">Create your first member ranking tier</p>
        </Card>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={rankings.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rankings.map((r) => (
                <SortableRankingCard
                  key={r.id}
                  ranking={r}
                  canManage={canManage}
                  onEdit={startEdit}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  onSetDefault={(id) => defaultMutation.mutate(id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

