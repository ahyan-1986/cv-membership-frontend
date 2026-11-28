import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Trophy, AlertCircle, X, Loader2, Sparkles, Copy, Check } from 'lucide-react';
import { spinApi, type SpinPrize } from '@/api/spin';
import { creditApi } from '@/api/credit';
import { copyToClipboard } from '@/utils/clipboard';
import { useBackdropClose } from '@/hooks/useBackdropClose';

interface InteractiveSpinWheelModalProps {
  phone: string;
  customerName?: string;
  topUpAmount?: number;
  topUpTierId?: string;
  packageName?: string;
  initialTickets?: number;
  onClose: () => void;
  onSpinComplete?: (result: any) => void;
}

// ─── Slice Label Formatting & Sizing Helper ────────────────────────────────────
interface ParsedSliceText {
  lines: string[];
  lineSizes: number[];
  lineGap: number;
}

function parseSliceText(label: string, sliceCount: number): ParsedSliceText {
  const clean = label.trim().replace(/(\d+)\s+%/g, '$1%');

  // Visual length calculation: CJK ~1.05 em, Latin/digits ~0.62 em
  const getVisualLen = (str: string) => {
    let len = 0;
    for (const ch of str) {
      len += ch.charCodeAt(0) > 255 ? 1.05 : 0.62;
    }
    return Math.max(len, 0.8);
  };

  const effectiveCount = Math.max(sliceCount, 4);
  const chordWidth = 2 * 33.0 * Math.sin(Math.PI / effectiveCount);
  const maxAllowedWidth = chordWidth * 0.90; // 10% safety margin for max readability

  const fitFontSize = (text: string, cap: number, floor: number = 2.1): number => {
    const vLen = getVisualLen(text);
    const target = maxAllowedWidth / vLen;
    return Math.max(Math.min(target, cap), floor);
  };

  let rawLines: string[] = [];

  // 1. Check for parentheses (Chinese or English), e.g. "小笼汤包1屉 (价值RM11.90) x2" or "果汁一杯 (价值RM8) x2"
  const parenMatch = clean.match(/^([^(（]+)[(（](.*)$/);
  if (parenMatch) {
    let mainTitle = parenMatch[1].trim();
    let sub = parenMatch[2].trim();

    // Clean up sub: remove any closing/opening brackets and format quantity
    sub = sub.replace(/[()（）]/g, ' ').trim();
    sub = sub.replace(/\s*([xX×])\s*(\d+)/g, ' ×$2');
    sub = sub.replace(/价值\s*RM/i, '价值RM');
    sub = sub.replace(/\s+/g, ' ').trim();

    // Split mainTitle if it has portion like "炸午餐肉 一份" or "小笼汤包 1屉"
    const titleParts = mainTitle.split(/\s+/);
    if (titleParts.length >= 2 && titleParts[0].length <= 5) {
      rawLines.push(titleParts[0], titleParts.slice(1).join(' '));
    } else if (mainTitle.length > 5 && /[\u4e00-\u9fa5]/.test(mainTitle)) {
      // Check if ends with unit like 1屉, 2粒, 1杯, 2只, 1份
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

    if (sub) {
      rawLines.push(sub);
    }
  } else {
    // 2. Check for explicit specs or quantity without parentheses, e.g. "牛油果奶昔 一份 x 1 价值RM10.90" or "金汤御品翅 RM88 x2"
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
      if (specPart) {
        rawLines.push(specPart);
      }
    } else if (qtyMatch) {
      const base = qtyMatch[1].trim();
      if (base.length > 5 && /[\u4e00-\u9fa5]/.test(base)) {
        const splitAt = Math.ceil(base.length / 2);
        rawLines = [base.slice(0, splitAt), base.slice(splitAt), `×${qtyMatch[2]}`];
      } else {
        rawLines = [base, `×${qtyMatch[2]}`];
      }
    } else {
      // General whitespace / single word handling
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

  const lines = rawLines.map(l => l.trim()).filter(Boolean);

  // Calculate per-line font sizes:
  // Title lines are given bold, generous sizing (3.4 - 5.0).
  // Secondary sub/spec lines are sized comfortably (2.3 - 2.8).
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

// ─── Wheel Slices Interleaving Helper ──────────────────────────────────────────
export interface WheelSliceItem {
  prizeId: string;
  label: string;
  color: string;
  textColor: string;
}

/**
 * Distributes prizes across the wheel slices according to each prize's wheelSlices count.
 * Disperses repeated items evenly across the circle using golden ratio phasing and an anti-clumping
 * pass so identical items never sit side-by-side.
 */
function distributeWheelSlices(activePrizes: SpinPrize[]): WheelSliceItem[] {
  if (!activePrizes || activePrizes.length === 0) return [];

  // Single prize edge case
  if (activePrizes.length === 1) {
    const p = activePrizes[0];
    const count = Math.max(1, p.wheelSlices || 1);
    return Array.from({ length: count }, () => ({
      prizeId: p.id,
      label: p.name || p.label || 'Prize',
      color: p.color || '#10b981',
      textColor: '#ffffff',
    }));
  }

  // Generate tokens with low-discrepancy golden-ratio phase dispersion
  interface Token {
    prize: SpinPrize;
    angle: number;
  }

  const tokens: Token[] = [];
  activePrizes.forEach((p, prizeIdx) => {
    const count = Math.max(1, p.wheelSlices || 1);
    // Golden-ratio conjugate (~0.618) provides maximum angular divergence
    const phase = (prizeIdx * 0.618033988749895) % 1;
    for (let j = 0; j < count; j++) {
      tokens.push({
        prize: p,
        angle: ((j / count) + phase) % 1,
      });
    }
  });

  // Sort tokens clockwise by target angle
  tokens.sort((a, b) => a.angle - b.angle);

  const slices: WheelSliceItem[] = tokens.map((t, idx) => ({
    prizeId: t.prize.id,
    label: t.prize.name || t.prize.label || 'Prize',
    color: t.prize.color || (idx % 2 === 0 ? '#10b981' : '#3b82f6'),
    textColor: '#ffffff',
  }));

  // Anti-clumping pass: if adjacent slices have identical prizeId, swap to disperse
  const N = slices.length;
  if (N > 2) {
    for (let pass = 0; pass < 5; pass++) {
      let hadCollision = false;
      for (let i = 0; i < N; i++) {
        const nextIdx = (i + 1) % N;
        if (slices[i].prizeId === slices[nextIdx].prizeId) {
          hadCollision = true;
          let swapped = false;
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
              swapped = true;
              break;
            }
          }
          if (!swapped) {
            for (let step = 2; step < N - 1; step++) {
              const j = (i + step) % N;
              if (slices[j].prizeId !== slices[i].prizeId) {
                const temp = slices[nextIdx];
                slices[nextIdx] = slices[j];
                slices[j] = temp;
                break;
              }
            }
          }
        }
      }
      if (!hadCollision) break;
    }
  }

  return slices;
}

export default function InteractiveSpinWheelModal({
  phone,
  customerName,
  topUpAmount,
  topUpTierId,
  packageName,
  initialTickets,
  onClose,
  onSpinComplete,
}: InteractiveSpinWheelModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [ticketsLeft, setTicketsLeft] = useState<number | undefined>(initialTickets);
  const [sessionResults, setSessionResults] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);

  // If initialTickets was not provided, fetch from customer lookup
  useQuery({
    queryKey: ['customer-tickets-modal', phone, topUpTierId],
    queryFn: async () => {
      const res = await creditApi.lookupCustomer(phone);
      const data = (res.data as any)?.data ?? res.data;
      if (data?.ticketPools && topUpTierId) {
        const pool = data.ticketPools.find((p: any) => p.topUpTierId === topUpTierId);
        if (pool && typeof pool.totalTickets === 'number') {
          setTicketsLeft(pool.totalTickets);
        }
      } else if (typeof data?.pendingSpins === 'number') {
        setTicketsLeft(data.pendingSpins);
      }
      return data;
    },
    enabled: initialTickets === undefined && !!phone,
  });

  const { data: prizesData, isLoading: prizesLoading } = useQuery({
    queryKey: ['spin-prizes-modal', topUpTierId],
    queryFn: () => spinApi.listPrizes({ tierId: topUpTierId, activeOnly: true }),
  });

  const rawPrizes: SpinPrize[] = ((prizesData?.data as any)?.data ?? (prizesData?.data as any) ?? []);
  const activePrizes = rawPrizes.filter((p: SpinPrize) => p.isActive && !p.isManualOnly && (!p.quantity || !p.usedQty || p.usedQty < p.quantity));

  // Build interleaved slices according to each prize's wheelSlices setting
  const slices = distributeWheelSlices(activePrizes);

  const spinMutation = useMutation({
    mutationFn: () => spinApi.executeSpin({ memberPhone: phone, topUpTierId }),
    onSuccess: (res) => {
      const data = (res.data as any)?.data ?? res.data;
      
      // Identify all slices on the wheel that correspond to the winning prize
      const winningPrizeId = data?.spinPrizeId;
      const winningLabel = (data?.prizeName || data?.prizeLabel || '').trim();

      const matchingIndices = slices
        .map((s, idx) => {
          if (winningPrizeId && s.prizeId === winningPrizeId) return idx;
          if (s.prizeId === (data as any)?.prizeId) return idx;
          if (s.label && winningLabel) {
            if (s.label === winningLabel || winningLabel.startsWith(s.label) || s.label.startsWith(winningLabel)) {
              return idx;
            }
          }
          return -1;
        })
        .filter(idx => idx !== -1);

      // Randomly pick one of the slices for this prize on the wheel
      let targetIndex = 0;
      if (matchingIndices.length > 0) {
        targetIndex = matchingIndices[Math.floor(Math.random() * matchingIndices.length)];
      } else if (typeof data?.prizeIndex === 'number' && data.prizeIndex >= 0 && data.prizeIndex < slices.length) {
        targetIndex = data.prizeIndex;
      }

      // Calculate target rotation angle so wheel lands directly on the selected slice
      const sliceAngle = 360 / Math.max(slices.length, 1);
      const targetAngle = 1800 + (360 - (targetIndex * sliceAngle + sliceAngle / 2));
      
      setSpinning(true);
      setRotation(targetAngle);

      // Wait for spin animation (3.5s)
      setTimeout(() => {
        setSpinning(false);
        setResult(data);
        if (typeof data?.poolTicketsLeft === 'number') {
          setTicketsLeft(data.poolTicketsLeft);
        } else if (typeof ticketsLeft === 'number' && ticketsLeft > 0) {
          setTicketsLeft(ticketsLeft - 1);
        }
        setSessionResults(prev => [data, ...prev]);
        if (onSpinComplete) onSpinComplete(data);
      }, 3600);
    },
    onError: (err: any) => {
      setSpinning(false);
      const msg = err?.response?.data?.error ?? err?.response?.data?.detail ?? 'Spin failed. Please try again.';
      setError(msg);
    },
  });

  const handleStartSpin = () => {
    if (spinning || result) return;
    setError('');
    spinMutation.mutate();
  };

  const handleSpinAgain = () => {
    setResult(null);
    setRotation(0);
    setError('');
  };

  // Add Escape key handler to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !spinning) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [spinning, onClose]);

  const prizeValue = typeof result?.prizeValue === 'number' ? result.prizeValue
    : typeof result?.creditAmount === 'number' ? result.creditAmount : 0;

  const backdropCloseProps = useBackdropClose(() => {
    if (!spinning) onClose();
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-fade-in" {...backdropCloseProps}>
      <div
        className="bg-[var(--bg-surface)] rounded-3xl shadow-2xl w-full max-w-xl sm:max-w-[650px] max-h-[92vh] flex flex-col overflow-hidden relative border border-[var(--border-subtle)]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header - Sticky at top so Close button is ALWAYS visible */}
        <div className="sticky top-0 z-30 shrink-0 bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-500 px-5 py-3.5 sm:px-6 sm:py-4 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="bg-white/95 px-2 py-1 rounded-xl shadow-xs shrink-0">
              <img src="https://containerverse.dev/wp-content/uploads/2025/12/cv-logo-white-word.svg" alt="Containerverse" className="h-8 w-auto object-contain" />
            </div>
            <div>
              <h3 className="font-black text-lg sm:text-xl leading-tight">
                {packageName ? `${packageName} Lucky Draw` : 'Lucky Draw Wheel'}
              </h3>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-xs text-amber-100 font-medium">
                  {customerName ? `${customerName} · ` : ''}
                  {packageName ? `Pool: ${packageName}` : `Top-Up: RM ${(topUpAmount ?? 0).toFixed(2)}`}
                </span>
                {typeof ticketsLeft === 'number' && ticketsLeft > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-white font-bold text-[10px] shadow-xs backdrop-blur-xs border border-white/30">
                    🎟️ {ticketsLeft} Ticket{ticketsLeft === 1 ? '' : 's'} Left
                  </span>
                )}
              </div>
            </div>
          </div>
          {!spinning && (
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-full bg-white/20 hover:bg-white/35 active:scale-95 text-white transition-all cursor-pointer shadow-xs shrink-0 flex items-center justify-center border border-white/30"
              title="Close modal"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>

        {/* Scrollable Content Area */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-center">
          {result ? (
            /* Result Winner Display */
            <div className="space-y-4 py-4 animate-scale-up">
              <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-4xl shadow-inner">
                🎉
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">Spin Winner</p>
                {result.packageName && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 text-xs font-bold my-1 border border-amber-300/40">
                    <span>🎰 Pool: {result.packageName}</span>
                  </div>
                )}
                <h4 className="text-2xl sm:text-3xl font-black text-[var(--text-1)] mt-1">{result.prizeName || '10% Cash Reward'}</h4>
                {prizeValue > 0 ? (
                  <p className="text-4xl sm:text-5xl font-black text-emerald-500 mt-2">
                    +RM {prizeValue.toFixed(2)}
                  </p>
                ) : (
                  <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-2">
                    Gift / Physical Prize
                  </p>
                )}
                <p className="text-xs sm:text-sm text-[var(--text-4)] mt-1.5">
                  {prizeValue > 0 ? 'Reward credited directly to wallet balance!' : 'Show this confirmation to counter staff to redeem!'}
                </p>

                {result.claimCode && (
                  <div className="mt-3 p-4 bg-gradient-to-r from-amber-500/10 via-yellow-500/15 to-amber-500/10 border-2 border-dashed border-amber-400/80 rounded-2xl text-center">
                    <p className="text-[11px] font-black tracking-wider text-amber-800 uppercase flex items-center justify-center gap-1.5">
                      <span>🎟️ Item Redemption Voucher</span>
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-1.5">
                      <span
                        onClick={async () => {
                          const ok = await copyToClipboard(result.claimCode);
                          if (ok) {
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }
                        }}
                        className="font-mono text-2xl sm:text-3xl font-black text-amber-950 tracking-widest bg-white/95 px-4 py-1.5 rounded-xl shadow-xs border border-amber-300 cursor-pointer hover:border-amber-500 hover:bg-white select-all transition-all"
                        title="Click to copy voucher code"
                      >
                        {result.claimCode}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyToClipboard(result.claimCode);
                          if (ok) {
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }
                        }}
                        className={`px-3.5 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0 ${
                          copied
                            ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'
                            : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                        title="Copy Voucher Code"
                      >
                        {copied ? <Check size={15} /> : <Copy size={15} />}
                        <span>{copied ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-amber-900/80 mt-1.5 font-medium">
                      {copied ? (
                        <span className="text-emerald-700 font-bold">✓ Voucher code copied to clipboard!</span>
                      ) : (
                        'WhatsApp notification sent! Present this code at counter to claim.'
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* Multiple ticket options */}
              {ticketsLeft !== undefined && ticketsLeft > 0 ? (
                <div className="space-y-3 pt-3">
                  <div className="p-3 bg-amber-500/10 border border-amber-300 rounded-2xl text-center">
                    <p className="text-sm font-bold text-amber-900 flex items-center justify-center gap-1.5">
                      <Sparkles size={16} className="text-amber-500 shrink-0" />
                      <span>You still have <strong className="text-base text-amber-700 underline font-black">{ticketsLeft} ticket{ticketsLeft === 1 ? '' : 's'}</strong> remaining!</span>
                    </p>
                    <p className="text-xs text-amber-700 mt-0.5">You can continue spinning now or save tickets for later.</p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={handleSpinAgain}
                      className="flex-1 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-red-600 via-amber-500 to-yellow-500 hover:from-red-500 hover:to-yellow-400 text-white font-black text-base transition-all shadow-lg hover:shadow-xl cursor-pointer flex items-center justify-center gap-2 transform active:scale-95"
                    >
                      <span>🎰 Spin Again ({ticketsLeft} Left)</span>
                    </button>
                    <button
                      onClick={onClose}
                      className="py-3.5 px-5 rounded-2xl bg-[var(--hover-bg)] hover:bg-[var(--border-default)] text-[var(--text-3)] hover:text-[var(--text-1)] font-bold text-sm transition-colors border border-[var(--border-subtle)] cursor-pointer"
                    >
                      Finish Later
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-semibold text-emerald-600">
                    ✨ All spin tickets for this pool have been used!
                  </p>
                  <button
                    onClick={onClose}
                    className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-lg transition-colors shadow-lg cursor-pointer"
                  >
                    Claim All & Finish
                  </button>
                </div>
              )}

              {/* Summary of all spins in current session */}
              {sessionResults.length > 1 && (
                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-left">
                  <p className="text-[11px] font-bold text-[var(--text-4)] uppercase tracking-wide mb-2">
                    Prizes Won in This Session ({sessionResults.length})
                  </p>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {sessionResults.map((sr, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[var(--hover-bg)]">
                        <span className="font-semibold text-[var(--text-2)]">Spin #{sessionResults.length - idx}: {sr.prizeName}</span>
                        <span className="font-bold text-emerald-600">
                          {sr.prizeValue > 0 ? `+RM ${sr.prizeValue.toFixed(2)}` : 'Gift'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : prizesLoading ? (
            /* Loading State */
            <div className="py-20 text-center space-y-3">
              <Loader2 size={36} className="animate-spin text-amber-500 mx-auto" />
              <p className="text-sm font-bold text-[var(--text-3)]">Loading {packageName ? `${packageName} ` : ''}prizes...</p>
            </div>
          ) : slices.length === 0 ? (
            /* Empty Pool State - Never show fake mock slices */
            <div className="py-12 px-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto text-3xl shadow-xs">
                ⚠️
              </div>
              <div>
                <h4 className="text-lg font-black text-[var(--text-1)]">No Active Prizes in this Pool</h4>
                <p className="text-xs text-[var(--text-4)] mt-1.5 max-w-sm mx-auto leading-relaxed">
                  There are currently no active prizes configured for <strong className="text-[var(--text-2)]">{packageName || 'this package pool'}</strong>.
                  Please configure prizes for this pool in Lucky Draw Settings.
                </p>
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[var(--hover-bg)] hover:bg-[var(--border-default)] text-[var(--text-1)] font-bold text-sm transition-colors cursor-pointer border border-[var(--border-subtle)]"
              >
                Close
              </button>
            </div>
          ) : (
            /* Wheel Display */
            <>
              <div className="relative w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] md:w-[480px] md:h-[480px] mx-auto my-1.5 drop-shadow-2xl">
                {/* Pointer indicator at top */}
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center filter drop-shadow-xl pointer-events-none">
                  <div className="w-0 h-0 border-l-[18px] border-l-transparent border-r-[18px] border-r-transparent border-t-[34px] border-t-red-600" />
                  <div className="w-4 h-4 rounded-full bg-amber-300 border-2 border-white -mt-1 shadow-xs" />
                </div>

                {/* Decorative Luxury Golden Rim Bezel */}
                <div className="w-full h-full rounded-full p-3 sm:p-3.5 bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-700 shadow-[0_0_35px_rgba(245,158,11,0.45)] relative">
                  {/* Rotating SVG Wheel */}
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
                        const tx = 50 + 33.0 * Math.cos((Math.PI * (midAngle - 90)) / 180);
                        const ty = 50 + 33.0 * Math.sin((Math.PI * (midAngle - 90)) / 180);

                        // Auto-flip text on bottom half (90° < midAngle < 270°) so text is never upside-down
                        const isBottom = midAngle > 90 && midAngle < 270;
                        const textAngle = isBottom ? midAngle + 180 : midAngle;

                        const { lines, lineSizes, lineGap } = parseSliceText(slice.label, slices.length);

                        return (
                          <g key={i}>
                            <path
                              d={`M50,50 L${x1},${y1} A50,50 0 0,1 ${x2},${y2} Z`}
                              fill={slice.color}
                              stroke="#ffffff"
                              strokeWidth="0.8"
                            />
                            <text
                              x={tx}
                              y={ty}
                              fill={slice.textColor || '#ffffff'}
                              textAnchor="middle"
                              dominantBaseline="central"
                              transform={`rotate(${textAngle}, ${tx}, ${ty})`}
                              stroke="rgba(0, 0, 0, 0.55)"
                              strokeWidth="0.14"
                              paintOrder="stroke fill"
                              style={{
                                letterSpacing: '-0.01em',
                                filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))',
                              }}
                            >
                              {lines.length === 1 ? (
                                <tspan fontSize={lineSizes[0]} fontWeight="900">
                                  {lines[0]}
                                </tspan>
                              ) : (
                                lines.map((line, lineIdx) => {
                                  const offset = (lineIdx - (lines.length - 1) / 2) * lineGap;
                                  const size = lineSizes[lineIdx] || lineSizes[0];
                                  const isTitle = lineIdx === 0;
                                  return (
                                    <tspan
                                      key={lineIdx}
                                      x={tx}
                                      dy={lineIdx === 0 ? offset : lineGap}
                                      fontSize={size}
                                      fontWeight={isTitle ? '900' : '800'}
                                    >
                                      {line}
                                    </tspan>
                                  );
                                })
                              )}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Center Hub Button with Dual Gold Ring */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-600 border-4 border-white shadow-2xl flex items-center justify-center ring-4 ring-amber-500/40">
                    <span className="text-2xl sm:text-3xl md:text-3xl font-black text-white drop-shadow">🎰</span>
                  </div>
                </div>
              </div>

                {typeof ticketsLeft === 'number' && ticketsLeft > 0 && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 text-amber-800 text-xs font-bold border border-amber-300/50 mt-1">
                    <Sparkles size={14} className="text-amber-500" />
                    <span>🎟️ Available Tickets in this Pool: <strong>{ticketsLeft}</strong></span>
                  </div>
                )}

                <div>
                  <button
                    onClick={handleStartSpin}
                    disabled={spinning || spinMutation.isPending || (ticketsLeft !== undefined && ticketsLeft <= 0)}
                    className="mt-1 px-10 sm:px-14 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 hover:from-red-500 hover:to-orange-500 text-white font-black text-base sm:text-lg shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {spinning || spinMutation.isPending ? (
                      <div className="flex items-center gap-2">
                        <Loader2 size={22} className="animate-spin text-white" />
                        <span>Spinning...</span>
                      </div>
                    ) : (
                      <span>SPIN NOW {typeof ticketsLeft === 'number' && ticketsLeft > 1 ? `(${ticketsLeft} TICKETS)` : ''}</span>
                    )}
                  </button>
                </div>

              {error && (
                <div className="flex items-center justify-center gap-2 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-medium border border-red-200">
                  <AlertCircle size={15} />
                  {error}
                </div>
              )}

              <p className="text-xs text-[var(--text-4)] font-medium">
                Tap <strong className="text-amber-600">SPIN NOW</strong> to reveal your top-up reward!
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
