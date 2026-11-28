import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Sparkles,
  Trophy,
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
  Gift,
  Coins,
  Ticket,
  ChevronRight,
  Info,
  CheckCircle2,
  Layers,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { spinApi, type SpinPrize, type TopUpTier } from '@/api/spin';

// ─── Native Canvas Confetti Helper (Zero external dependency) ────────────────
function fireConfetti() {
  try {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '99999';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (document.body.contains(canvas)) document.body.removeChild(canvas);
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);

    const colors = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#ffd700', '#8b5cf6'];
    const particles = Array.from({ length: 70 }).map(() => ({
      x: window.innerWidth * 0.5 + (Math.random() - 0.5) * 120,
      y: window.innerHeight * 0.55,
      vx: (Math.random() - 0.5) * 16,
      vy: -Math.random() * 14 - 6,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 12,
    }));

    const start = performance.now();
    const duration = 2600;

    const render = (time: number) => {
      const elapsed = time - start;
      if (elapsed > duration) {
        if (document.body.contains(canvas)) document.body.removeChild(canvas);
        return;
      }

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const progress = elapsed / duration;
      const fade = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.42; // gravity
        p.rot += p.rotSpeed;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, fade);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }

      requestAnimationFrame(render);
    };

    requestAnimationFrame(render);
  } catch {
    // Ignore fallback
  }
}

// ─── Clean Slice Label Extractor (For Uncluttered High-Density Wheels) ────────
interface CleanSliceLabel {
  title: string;
  valueTag: string;
}

function getCleanSliceLabel(rawLabel: string): CleanSliceLabel {
  let clean = (rawLabel || '').trim();

  // 1. Extract value tag like (价值RM48), 价值RM48, or RM48
  let valueTag = '';
  const valMatch = clean.match(/(?:价值\s*RM|价值RM|RM)\s*(\d+(?:\.\d+)?)/i);
  if (valMatch) {
    valueTag = `RM${valMatch[1]}`;
  }

  // 2. Remove bracketed text like (价值RM48) or (1kg)
  clean = clean.replace(/[（(][^）)]*[）)]/g, ' ').trim();
  clean = clean.replace(/价值\s*RM\s*\d+(?:\.\d+)?/gi, ' ').trim();

  // 3. Standalone cash / percentage, e.g. "RM50", "RM 150", "10% Cashback"
  const cashMatch = clean.match(/^(?:RM\s*\d+|[\d.]+%\s*(?:Cashback|Bonus)?)/i);
  if (cashMatch) {
    return { title: cashMatch[0].replace(/\s+/g, ' ').trim(), valueTag: '' };
  }

  // 4. Chinese dish name
  const chineseMatch = clean.match(/[\u4e00-\u9fa5]+/g);
  if (chineseMatch && chineseMatch.length > 0) {
    let cnTitle = chineseMatch.join('');
    // Strip decorative marketing prefixes if title is lengthy
    if (cnTitle.length > 4) {
      cnTitle = cnTitle.replace(/^(镇店|鲜活|招牌|秘制|经典|精品)/, '');
    }
    // Truncate to max 5 chars for crisp presentation
    if (cnTitle.length > 5) {
      cnTitle = cnTitle.slice(0, 5);
    }
    return { title: cnTitle, valueTag };
  }

  // 5. English / alphanumeric title
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return { title: words.join(' ').slice(0, 14), valueTag };
  }
  return { title: words.slice(0, 2).join(' ').slice(0, 14), valueTag };
}

// ─── Text Fitting & Sizing Helper ─────────────────────────────────────────────
interface ParsedSliceText {
  lines: string[];
  lineSizes: number[];
  lineGap: number;
}

function parseSliceText(label: string, sliceCount: number): ParsedSliceText {
  const clean = label.trim().replace(/(\d+)\s+%/g, '$1%');

  const getVisualLen = (str: string) => {
    let len = 0;
    for (const ch of str) {
      len += ch.charCodeAt(0) > 255 ? 1.05 : 0.62;
    }
    return Math.max(len, 0.8);
  };

  const effectiveCount = Math.max(sliceCount, 4);
  const chordWidth = 2 * 33.0 * Math.sin(Math.PI / effectiveCount);
  const maxAllowedWidth = chordWidth * 0.90;

  const fitFontSize = (text: string, cap: number, floor: number = 2.1): number => {
    const vLen = getVisualLen(text);
    const target = maxAllowedWidth / vLen;
    return Math.max(Math.min(target, cap), floor);
  };

  let rawLines: string[] = [];

  const parenMatch = clean.match(/^([^(（]+)[(（](.*)$/);
  if (parenMatch) {
    let mainTitle = parenMatch[1].trim();
    let sub = parenMatch[2].trim();
    sub = sub.replace(/[()（）]/g, ' ').trim();
    sub = sub.replace(/\s*([xX×])\s*(\d+)/g, ' ×$2');
    sub = sub.replace(/价值\s*RM/i, '价值RM');
    sub = sub.replace(/\s+/g, ' ').trim();

    const titleParts = mainTitle.split(/\s+/);
    if (titleParts.length >= 2 && titleParts[0].length <= 5) {
      rawLines.push(titleParts[0], titleParts.slice(1).join(' '));
    } else if (mainTitle.length > 5 && /[\u4e00-\u9fa5]/.test(mainTitle)) {
      const unitMatch = mainTitle.match(/^(.*?)(\d+[屉粒杯只份包碗盘听罐]|一份|两粒|两只)$/);
      if (unitMatch && unitMatch[1].length <= 5) {
        rawLines.push(unitMatch[1], unitMatch[2]);
      } else {
        const splitAt = Math.ceil(mainTitle.length / 2);
        rawLines.push(mainTitle.slice(0, splitAt), mainTitle.slice(splitAt));
      }
    } else {
      rawLines.push(mainTitle);
    }

    if (sub) rawLines.push(sub);
  } else {
    const specMatch = clean.match(/^(.*?)\s+(价值\s*RM|RM|\d+g|\d+kg|[xX×]\s*\d+)(.*)$/i);
    const qtyMatch = !specMatch ? clean.match(/^(.*?)\s+[xX×]\s*(\d+)$/) : null;

    if (specMatch) {
      let mainPart = specMatch[1].trim();
      let specPart = (specMatch[2] + specMatch[3]).trim();
      specPart = specPart.replace(/\s*([xX×])\s*(\d+)/g, ' ×$2');
      specPart = specPart.replace(/价值\s*RM/i, '价值RM');
      specPart = specPart.replace(/\s+/g, ' ').trim();

      const titleParts = mainPart.split(/\s+/);
      if (titleParts.length >= 2 && titleParts[0].length <= 5) {
        rawLines.push(titleParts[0], titleParts.slice(1).join(' '));
      } else if (mainPart.length > 5 && /[\u4e00-\u9fa5]/.test(mainPart)) {
        const splitAt = Math.ceil(mainPart.length / 2);
        rawLines.push(mainPart.slice(0, splitAt), mainPart.slice(splitAt));
      } else {
        rawLines.push(mainPart);
      }
      if (specPart) rawLines.push(specPart);
    } else if (qtyMatch) {
      const base = qtyMatch[1].trim();
      if (base.length > 5 && /[\u4e00-\u9fa5]/.test(base)) {
        const splitAt = Math.ceil(base.length / 2);
        rawLines = [base.slice(0, splitAt), base.slice(splitAt), `×${qtyMatch[2]}`];
      } else {
        rawLines = [base, `×${qtyMatch[2]}`];
      }
    } else {
      const words = clean.split(/\s+/);
      if (words.length <= 1) {
        const single = words[0] || '';
        if (single.length > 5 && /[\u4e00-\u9fa5]/.test(single)) {
          const splitAt = Math.ceil(single.length / 2);
          rawLines = [single.slice(0, splitAt), single.slice(splitAt)];
        } else {
          rawLines = [single];
        }
      } else if (words.length === 2) {
        rawLines = words;
      } else {
        const mid = Math.ceil(words.length / 2);
        rawLines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
      }
    }
  }

  const lines = rawLines.map((l) => l.trim()).filter(Boolean);
  const lineSizes: number[] = [];
  if (lines.length === 1) {
    const isShortCash = /^(RM\s*\d+|[\d.]+%)$/i.test(lines[0]);
    const maxCap = isShortCash && lines[0].length <= 5 ? 5.2 : 4.6;
    lineSizes.push(fitFontSize(lines[0], maxCap, 3.4));
  } else if (lines.length === 2) {
    lineSizes.push(fitFontSize(lines[0], 3.8, 2.8));
    lineSizes.push(fitFontSize(lines[1], 2.9, 2.3));
  } else {
    for (let i = 0; i < lines.length; i++) {
      if (i === 0) {
        lineSizes.push(fitFontSize(lines[i], 3.5, 2.7));
      } else if (i === lines.length - 1) {
        lineSizes.push(fitFontSize(lines[i], 2.5, 2.1));
      } else {
        lineSizes.push(fitFontSize(lines[i], 3.0, 2.4));
      }
    }
  }

  const primaryFontSize = lineSizes[0] || 3.0;
  const lineGap = lines.length >= 3 ? primaryFontSize * 1.15 : primaryFontSize * 1.25;

  return { lines, lineSizes, lineGap };
}

// ─── Slice Interleaving Helper ────────────────────────────────────────────────
interface WheelSliceItem {
  prizeId: string;
  label: string;
  color: string;
  textColor: string;
  icon?: string;
  prizeType?: string;
  creditAmount?: number;
}

function distributeWheelSlices(activePrizes: SpinPrize[]): WheelSliceItem[] {
  if (!activePrizes || activePrizes.length === 0) return [];

  if (activePrizes.length === 1) {
    const p = activePrizes[0];
    const count = Math.max(1, p.wheelSlices || 1);
    return Array.from({ length: count }, () => ({
      prizeId: p.id,
      label: p.name || p.label || 'Prize',
      color: p.color || '#10b981',
      textColor: '#ffffff',
      icon: p.icon,
      prizeType: p.prizeType,
      creditAmount: p.creditAmount || p.prizeValue,
    }));
  }

  interface Token {
    prize: SpinPrize;
    angle: number;
  }

  const tokens: Token[] = [];
  activePrizes.forEach((p, prizeIdx) => {
    const count = Math.max(1, p.wheelSlices || 1);
    const phase = (prizeIdx * 0.618033988749895) % 1;
    for (let j = 0; j < count; j++) {
      tokens.push({
        prize: p,
        angle: (j / count + phase) % 1,
      });
    }
  });

  tokens.sort((a, b) => a.angle - b.angle);

  const slices: WheelSliceItem[] = tokens.map((t, idx) => ({
    prizeId: t.prize.id,
    label: t.prize.name || t.prize.label || 'Prize',
    color: t.prize.color || (idx % 2 === 0 ? '#10b981' : '#3b82f6'),
    textColor: '#ffffff',
    icon: t.prize.icon,
    prizeType: t.prize.prizeType,
    creditAmount: t.prize.creditAmount || t.prize.prizeValue,
  }));

  const N = slices.length;
  if (N > 2) {
    for (let pass = 0; pass < 5; pass++) {
      let hadCollision = false;
      for (let i = 0; i < N; i++) {
        const nextIdx = (i + 1) % N;
        if (slices[i].prizeId === slices[nextIdx].prizeId) {
          hadCollision = true;
          for (let step = 2; step < N - 1; step++) {
            const j = (i + step) % N;
            const prevJ = (j - 1 + N) % N;
            const nextJ = (j + 1) % N;
            if (
              slices[j].prizeId !== slices[i].prizeId &&
              slices[nextIdx].prizeId !== slices[prevJ].prizeId &&
              slices[nextIdx].prizeId !== slices[nextJ].prizeId
            ) {
              const temp = slices[nextIdx];
              slices[nextIdx] = slices[j];
              slices[j] = temp;
              break;
            }
          }
        }
      }
      if (!hadCollision) break;
    }
  }

  return slices;
}

// ─── Main Wheel Preview Page ──────────────────────────────────────────────────
export default function WheelPreviewPage() {
  const { activeProject } = useProject();
  const [selectedTierId, setSelectedTierId] = useState<string>(() => {
    return sessionStorage.getItem('llk_wheel_preview_tier') || 'all';
  });
  const [rotation, setRotation] = useState<number>(0);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [demoWinner, setDemoWinner] = useState<WheelSliceItem | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [labelMode, setLabelMode] = useState<'clean' | 'full'>('clean');
  const [sliceDensity, setSliceDensity] = useState<'unique' | 'all'>('all');
  const [hoveredPrizeId, setHoveredPrizeId] = useState<string | null>(null);

  // Fetch top-up packages/tiers
  const { data: tiersData, isLoading: tiersLoading } = useQuery({
    queryKey: ['spin-tiers', activeProject?.id],
    queryFn: () => spinApi.listTopUpTiers(),
    enabled: !!activeProject,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const tiers: TopUpTier[] = (tiersData?.data as any)?.data ?? (tiersData?.data as any) ?? [];

  // Fetch all wheel prizes (active, non-manual only)
  // Note: spinApi.listPrizes() without activeOnly param returns all prizes across all packages
  const { data: prizesData, isLoading: prizesLoading } = useQuery({
    queryKey: ['spin-prizes', activeProject?.id],
    queryFn: () => spinApi.listPrizes(),
    enabled: !!activeProject,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const allWheelPrizes: SpinPrize[] = useMemo(() => {
    const raw = (prizesData?.data as any)?.data ?? (prizesData?.data as any) ?? [];
    return raw
      .filter((p: any) => !p.isManualOnly && p.isActive !== false)
      .map((p: any) => ({
        ...p,
        name: p.name || p.label || 'Prize',
        label: p.label || p.name || 'Prize',
        prizeValue: typeof p.prizeValue === 'number' ? p.prizeValue : (p.creditAmount ?? 0),
        creditAmount: typeof p.creditAmount === 'number' ? p.creditAmount : (p.prizeValue ?? 0),
      }));
  }, [prizesData]);

  const handleSelectTier = (tierId: string) => {
    setSelectedTierId(tierId);
    sessionStorage.setItem('llk_wheel_preview_tier', tierId);
    handleReset();
  };

  // Set default tier once tiers are loaded if not set yet or not found in current project
  useEffect(() => {
    if (tiers.length > 0) {
      if (selectedTierId === 'all') {
        const firstId = tiers[0].id || 'all';
        setSelectedTierId(firstId);
        sessionStorage.setItem('llk_wheel_preview_tier', firstId);
      } else if (selectedTierId !== 'all' && !tiers.some((t) => t.id === selectedTierId)) {
        const firstId = tiers[0].id || 'all';
        setSelectedTierId(firstId);
        sessionStorage.setItem('llk_wheel_preview_tier', firstId);
      }
    }
  }, [tiers, selectedTierId]);

  // Current selected tier object
  const currentTier = useMemo(() => {
    if (selectedTierId === 'all') return null;
    return tiers.find((t) => t.id === selectedTierId) || null;
  }, [tiers, selectedTierId]);

  // Filter prizes for the selected package pool
  const activePoolPrizes = useMemo(() => {
    if (selectedTierId === 'all') {
      return allWheelPrizes;
    }
    return allWheelPrizes.filter((p) => p.topUpTierId === selectedTierId);
  }, [allWheelPrizes, selectedTierId]);

  // Slices on the wheel
  const slices = useMemo(() => {
    if (sliceDensity === 'unique') {
      return activePoolPrizes.map((p, idx) => ({
        prizeId: p.id,
        label: p.name || p.label || 'Prize',
        color: p.color || (idx % 2 === 0 ? '#10b981' : '#3b82f6'),
        textColor: '#ffffff',
        icon: p.icon,
        prizeType: p.prizeType,
        creditAmount: p.creditAmount || p.prizeValue,
      }));
    }
    return distributeWheelSlices(activePoolPrizes);
  }, [activePoolPrizes, sliceDensity]);

  // Toggle fullscreen mode for tablet presentation
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Demo spin simulation (strictly visual — no database mutation)
  const handleDemoSpin = () => {
    if (spinning || slices.length === 0) return;

    setSpinning(true);
    setDemoWinner(null);

    // Pick a random slice uniformly for demo preview
    const targetIdx = Math.floor(Math.random() * slices.length);
    const sliceAngle = 360 / slices.length;
    // Calculate rotation to align the slice under the top pointer (pointer is at 0° top)
    const targetMidAngle = targetIdx * sliceAngle + sliceAngle / 2;
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 3));
    const targetRotation = extraSpins + (360 - targetMidAngle);

    setRotation(targetRotation);

    setTimeout(() => {
      setSpinning(false);
      const won = slices[targetIdx];
      setDemoWinner(won);

      // Fire celebratory confetti!
      fireConfetti();
    }, 3600);
  };

  const handleReset = () => {
    setRotation(0);
    setDemoWinner(null);
  };

  return (
    <div className={`space-y-6 ${isFullscreen ? 'p-6 bg-slate-900 text-white min-h-screen' : ''}`}>
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <Sparkles size={22} className="animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-[var(--text-1)] tracking-tight">
                Lucky Draw Wheel Preview
              </h1>
              <p className="text-xs text-[var(--text-4)]">
                Customer presentation mode · Show customers the rewards they can win for each package
              </p>
            </div>
          </div>
        </div>

        {/* Actions: Fullscreen toggle & Test Spin */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleFullscreen}
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--hover-bg)] text-[var(--text-2)] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Presentation'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
          </button>
        </div>
      </div>

      {/* ── Package Tiers Selector Bar ── */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-3 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-4)] px-2 shrink-0 flex items-center gap-1">
            <Layers size={14} className="text-amber-500" />
            <span>Select Package:</span>
          </div>

          {tiers.map((t) => {
            const isSelected = selectedTierId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTier(t.id || 'all')}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-md shadow-amber-500/25 scale-[1.02]'
                    : 'bg-[var(--hover-bg)] text-[var(--text-2)] hover:bg-[var(--border-default)] hover:text-[var(--text-1)]'
                }`}
              >
                <span>🎰 {t.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-[var(--bg-surface)] text-amber-600'
                  }`}
                >
                  RM {t.minTopUp.toFixed(0)}
                </span>
              </button>
            );
          })}

          {tiers.length > 1 && (
            <button
              type="button"
              onClick={() => handleSelectTier('all')}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                selectedTierId === 'all'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-md'
                  : 'bg-[var(--hover-bg)] text-[var(--text-3)] hover:text-[var(--text-1)]'
              }`}
            >
              All Packages
            </button>
          )}
        </div>
      </div>

      {/* ── Package Spotlight Banner ── */}
      {currentTier && (
        <div className="bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-amber-500/10 border border-amber-300/60 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black text-xl shadow-md shrink-0">
              🎁
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base sm:text-lg font-black text-[var(--text-1)]">{currentTier.label}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white font-extrabold text-xs">
                  Top Up RM {currentTier.minTopUp.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-3)] mt-0.5">
                Top up this package to unlock a spin on this lucky draw wheel!
                {currentTier.cashBonus > 0 && (
                  <strong className="text-emerald-600 ml-1">
                    + Includes Free RM {currentTier.cashBonus.toFixed(2)} Bonus Credit!
                  </strong>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 font-bold text-xs shadow-2xs border border-amber-200">
              ✨ {activePoolPrizes.length} Rewards in Pool
            </span>
          </div>
        </div>
      )}

      {/* ── Main Layout: Wheel on Left, Prize Showcase on Right ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: The Wheel Stage */}
        <div className="lg:col-span-7 bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-6 shadow-sm flex flex-col items-center justify-center relative overflow-hidden">
          {/* Background Ambient Glow */}
          <div className="absolute w-72 h-72 rounded-full bg-amber-400/15 blur-3xl -top-10 -left-10 pointer-events-none" />
          <div className="absolute w-72 h-72 rounded-full bg-yellow-400/15 blur-3xl -bottom-10 -right-10 pointer-events-none" />

          {/* Wheel Header Badge */}
          <div className="text-center mb-1 z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-xs uppercase tracking-wider border border-amber-300/40">
              <Sparkles size={13} className="text-amber-500" />
              <span>{currentTier?.label || 'Lucky Draw'} Wheel Preview</span>
            </span>
          </div>

          {/* Presentation Toolbar: Slice Density & Label Detail */}
          {!tiersLoading && !prizesLoading && activePoolPrizes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-md my-2 px-1 z-10">
              {/* Slice density */}
              <div className="flex items-center gap-1 bg-[var(--hover-bg)] p-1 rounded-xl border border-[var(--border-subtle)] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSliceDensity('all');
                    handleReset();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    sliceDensity === 'all'
                      ? 'bg-[var(--bg-surface)] text-amber-600 shadow-2xs'
                      : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                  }`}
                  title="Show all distributed / multiplier slices"
                >
                  <span>🎡 All Slices</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSliceDensity('unique');
                    handleReset();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    sliceDensity === 'unique'
                      ? 'bg-[var(--bg-surface)] text-amber-600 shadow-2xs'
                      : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                  }`}
                  title="Show 1 spacious slice per unique reward"
                >
                  <span>🎯 1 Slice / Reward</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                    {activePoolPrizes.length}
                  </span>
                </button>
              </div>

              {/* Label Detail Mode */}
              <div className="flex items-center gap-1 bg-[var(--hover-bg)] p-1 rounded-xl border border-[var(--border-subtle)] text-xs">
                <button
                  type="button"
                  onClick={() => setLabelMode('clean')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    labelMode === 'clean'
                      ? 'bg-[var(--bg-surface)] text-amber-600 shadow-2xs'
                      : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                  }`}
                  title="Concise dish names & rim value badges — no overlapping"
                >
                  ✨ Clean
                </button>
                <button
                  type="button"
                  onClick={() => setLabelMode('full')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    labelMode === 'full'
                      ? 'bg-[var(--bg-surface)] text-amber-600 shadow-2xs'
                      : 'text-[var(--text-4)] hover:text-[var(--text-2)]'
                  }`}
                  title="Show full raw item text"
                >
                  📄 Full Text
                </button>
              </div>
            </div>
          )}

          {tiersLoading || prizesLoading ? (
            <div className="py-28 text-center space-y-3">
              <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-[var(--text-4)] font-bold">Loading wheel prizes...</p>
            </div>
          ) : slices.length === 0 ? (
            <div className="py-24 px-6 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-3xl mx-auto shadow-inner">
                🎡
              </div>
              <h3 className="text-lg font-bold text-[var(--text-1)]">No Wheel Prizes Assigned Yet</h3>
              <p className="text-xs text-[var(--text-4)] max-w-sm mx-auto">
                No active prizes have been assigned to this package pool yet. Wheel slices will appear here once prizes
                are linked.
              </p>
            </div>
          ) : (
            <div className="w-full flex flex-col items-center">
              {/* The SVG Rotating Wheel Container */}
              <div className="relative w-[320px] h-[320px] sm:w-[420px] sm:h-[420px] md:w-[460px] md:h-[460px] mx-auto my-3 drop-shadow-2xl">
                {/* Needle / Pointer at top */}
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center filter drop-shadow-xl pointer-events-none">
                  <div className="w-0 h-0 border-l-[18px] border-l-transparent border-r-[18px] border-r-transparent border-t-[34px] border-t-red-600" />
                  <div className="w-4 h-4 rounded-full bg-amber-300 border-2 border-white -mt-1 shadow-xs" />
                </div>

                {/* Golden Rim Bezel */}
                <div className="w-full h-full rounded-full p-3 sm:p-3.5 bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-700 shadow-[0_0_40px_rgba(245,158,11,0.45)] relative">
                  {/* Rotating Inner Wheel */}
                  <div
                    className="w-full h-full rounded-full shadow-inner border-2 border-amber-200/90 overflow-hidden relative transition-transform"
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transition: spinning ? 'transform 3.5s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
                    }}
                  >
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                      {slices.map((slice, i) => {
                        const angle = 360 / slices.length;
                        const startAngle = i * angle;
                        const endAngle = (i + 1) * angle;

                        const x1 = 50 + 50 * Math.cos((Math.PI * (startAngle - 90)) / 180);
                        const y1 = 50 + 50 * Math.sin((Math.PI * (startAngle - 90)) / 180);
                        const x2 = 50 + 50 * Math.cos((Math.PI * (endAngle - 90)) / 180);
                        const y2 = 50 + 50 * Math.sin((Math.PI * (endAngle - 90)) / 180);

                        const midAngle = startAngle + angle / 2;
                        const isBottom = midAngle > 90 && midAngle < 270;
                        const isHovered = hoveredPrizeId === slice.prizeId;
                        const cleanInfo = getCleanSliceLabel(slice.label);

                        return (
                          <g
                            key={i}
                            onMouseEnter={() => setHoveredPrizeId(slice.prizeId)}
                            onMouseLeave={() => setHoveredPrizeId(null)}
                            className="cursor-pointer"
                          >
                            <path
                              d={`M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`}
                              fill={slice.color}
                              stroke={isHovered ? '#fef08a' : '#ffffff'}
                              strokeWidth={isHovered ? '1.2' : '0.55'}
                              className="transition-all"
                            />

                            {labelMode === 'clean' ? (
                              <g transform={`rotate(${midAngle}, 50, 50)`}>
                                {/* Outer Rim Value Tag (if present) */}
                                {cleanInfo.valueTag && (
                                  <text
                                    x="50"
                                    y="6.8"
                                    fill="#fef08a"
                                    fontSize={slices.length > 14 ? '2.0' : '2.4'}
                                    fontWeight="900"
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.9))' }}
                                  >
                                    {cleanInfo.valueTag}
                                  </text>
                                )}

                                {/* Clean Spoke Title (Centered along ray, zero cross-slice bleed) */}
                                <text
                                  x="50"
                                  y={cleanInfo.valueTag ? 23.5 : 21.5}
                                  transform={`rotate(${isBottom ? 90 : -90}, 50, ${cleanInfo.valueTag ? 23.5 : 21.5})`}
                                  fill="#ffffff"
                                  fontSize={
                                    slices.length <= 8
                                      ? (cleanInfo.title.length <= 4 ? 4.2 : 3.7)
                                      : slices.length <= 14
                                      ? (cleanInfo.title.length <= 4 ? 3.6 : 3.2)
                                      : (cleanInfo.title.length <= 4 ? 3.1 : 2.7)
                                  }
                                  fontWeight="900"
                                  textAnchor="middle"
                                  dominantBaseline="central"
                                  letterSpacing="0.04em"
                                  style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.95))' }}
                                >
                                  {cleanInfo.title}
                                </text>
                              </g>
                            ) : (
                              (() => {
                                const tx = 50 + 33.0 * Math.cos((Math.PI * (midAngle - 90)) / 180);
                                const ty = 50 + 33.0 * Math.sin((Math.PI * (midAngle - 90)) / 180);
                                const textAngle = isBottom ? midAngle + 180 : midAngle;
                                const { lines, lineSizes, lineGap } = parseSliceText(slice.label, slices.length);

                                return (
                                  <text
                                    x={tx}
                                    y={ty}
                                    fill="#ffffff"
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    transform={`rotate(${textAngle}, ${tx}, ${ty})`}
                                    className="font-black select-none pointer-events-none drop-shadow-md"
                                    style={{
                                      filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))',
                                    }}
                                  >
                                    {lines.map((line, lIdx) => {
                                      const size = lineSizes[lIdx] || 2.8;
                                      const offset = (lIdx - (lines.length - 1) / 2) * lineGap;
                                      return (
                                        <tspan key={lIdx} x={tx} dy={lIdx === 0 ? offset : lineGap} fontSize={size}>
                                          {line}
                                        </tspan>
                                      );
                                    })}
                                  </text>
                                );
                              })()
                            )}
                          </g>
                        );
                      })}
                    </svg>

                    {/* Center Hub */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-yellow-300 via-amber-400 to-yellow-500 shadow-2xl border-4 border-white flex items-center justify-center">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-amber-600 flex items-center justify-center text-white font-black text-xs shadow-inner">
                          SPIN
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Demo Spin Controls */}
              <div className="w-full max-w-sm mt-3 space-y-2">
                <button
                  type="button"
                  onClick={handleDemoSpin}
                  disabled={spinning || slices.length === 0}
                  className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-600 via-amber-500 to-yellow-500 hover:from-red-500 hover:to-yellow-400 text-white font-black text-base shadow-lg shadow-amber-500/30 hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  <Play size={18} fill="currentColor" />
                  <span>{spinning ? 'Spinning Demonstration...' : 'Try Demo Spin Preview'}</span>
                </button>

                {rotation > 0 && !spinning && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="w-full py-2 text-xs font-bold text-[var(--text-4)] hover:text-[var(--text-2)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <RotateCcw size={12} />
                    <span>Reset Wheel Position</span>
                  </button>
                )}
              </div>

              {/* Demo Winner Celebratory Banner */}
              {demoWinner && (
                <div className="w-full max-w-md mt-4 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/20 to-amber-500/15 border border-amber-400/80 text-center animate-scale-up">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white font-black text-[10px] uppercase tracking-wider">
                    🎉 Demo Landed On
                  </span>
                  <p className="text-xl font-black text-[var(--text-1)] mt-1.5">{demoWinner.label}</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium mt-0.5">
                    This is a visual preview for customer demonstration.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Customer-Facing Prize Showcase */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-6 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-amber-500" />
                <h3 className="font-bold text-[var(--text-1)] text-base">What You Can Win</h3>
              </div>
              <span className="text-xs font-bold text-[var(--text-4)] bg-[var(--hover-bg)] px-2.5 py-1 rounded-full">
                {activePoolPrizes.length} Prize Option{activePoolPrizes.length === 1 ? '' : 's'}
              </span>
            </div>

            <p className="text-xs text-[var(--text-4)] mb-4 leading-relaxed">
              Every top-up earns guaranteed exciting chances to win cash credits, special dining vouchers, and complimentary food gifts!
            </p>

            {/* Prize Cards List — Clean, confidential (zero weights / probabilities / quantities shown) */}
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {activePoolPrizes.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--text-4)]">
                  No prizes assigned to this package pool.
                </div>
              ) : (
                activePoolPrizes.map((p, idx) => {
                  const isHovered = hoveredPrizeId === p.id;
                  return (
                    <div
                      key={p.id || idx}
                      onMouseEnter={() => setHoveredPrizeId(p.id)}
                      onMouseLeave={() => setHoveredPrizeId(null)}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center gap-3.5 group cursor-pointer ${
                        isHovered
                          ? 'bg-amber-500/10 border-amber-400 ring-2 ring-amber-400/50 shadow-sm'
                          : 'bg-[var(--hover-bg)] border-[var(--border-subtle)] hover:border-amber-400/50'
                      }`}
                    >
                      {/* Prize Color Bullet / Icon */}
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-lg font-black shadow-xs shrink-0"
                        style={{ backgroundColor: p.color || '#f59e0b' }}
                      >
                        {p.icon || '🎁'}
                      </div>

                      {/* Prize Title exactly added by user */}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[var(--text-1)] break-words group-hover:text-amber-600 transition-colors">
                          {p.name || p.label}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Customer Assurance Footer Note */}
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-4)]">
              <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
              <p>
                Prizes won on the lucky draw wheel are credited immediately to your member wallet balance or issued as digital vouchers ready for counter redemption.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
