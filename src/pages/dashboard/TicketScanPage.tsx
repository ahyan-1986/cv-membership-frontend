import { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { CheckCircle2, XCircle, ScanLine, RotateCcw, Keyboard } from 'lucide-react';
import { validateTicket, checkInTicket } from '@/api/events';
import type { EventTicket } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type ScanState = 'idle' | 'scanning' | 'validating' | 'confirmed' | 'error';

export default function TicketScanPage() {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const [state, setState] = useState<ScanState>('idle');
  const [ticket, setTicket] = useState<EventTicket | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [useManual, setUseManual] = useState(false);

  // Mount the scanner when entering scan mode
  useEffect(() => {
    if (state !== 'scanning' || useManual) return;

    const scanner = new Html5QrcodeScanner(
      'qr-scanner-container',
      { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1 },
      false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear().catch(() => {});
        handleToken(decodedText);
      },
      () => {} // ignore errors during scan
    );

    scannerRef.current = scanner;

    return () => {
      scanner.clear().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, useManual]);

  async function handleToken(token: string) {
    setState('validating');
    setErrorMsg('');
    try {
      // First validate — shows ticket info
      const validated = await validateTicket(token);
      if (validated.status === 'used') {
        setTicket(validated);
        setState('error');
        setErrorMsg('This ticket has already been used.');
        return;
      }
      if (validated.status === 'cancelled') {
        setTicket(validated);
        setState('error');
        setErrorMsg('This ticket has been cancelled.');
        return;
      }
      // Check in
      const checkedIn = await checkInTicket(token);
      setTicket(checkedIn);
      setState('confirmed');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ticket not found or invalid.';
      setErrorMsg(message);
      setTicket(null);
      setState('error');
    }
  }

  function reset() {
    setState('idle');
    setTicket(null);
    setErrorMsg('');
    setManualToken('');
  }

  function startScan() {
    setState('scanning');
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (manualToken.trim()) handleToken(manualToken.trim());
  }

  function formatDate(iso?: string) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  return (
    <div className="p-6 max-w-lg mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Ticket Scanner</h1>
        <p className="text-sm text-gray-500 mt-0.5">Scan member QR codes to check them in</p>
      </div>

      {/* Mode toggle */}
      {state === 'idle' && (
        <div className="flex gap-2">
          <Button
            onClick={() => { setUseManual(false); startScan(); }}
            className="flex items-center gap-2 flex-1"
          >
            <ScanLine size={16} /> Scan QR Code
          </Button>
          <Button
            variant="outline"
            onClick={() => { setUseManual(true); startScan(); }}
            className="flex items-center gap-2 flex-1"
          >
            <Keyboard size={16} /> Enter Manually
          </Button>
        </div>
      )}

      {/* Scanner */}
      {state === 'scanning' && !useManual && (
        <div className="space-y-3">
          <div id="qr-scanner-container" className="rounded-xl overflow-hidden" />
          <Button variant="outline" className="w-full" onClick={reset}>Cancel</Button>
        </div>
      )}

      {/* Manual input */}
      {state === 'scanning' && useManual && (
        <form onSubmit={handleManualSubmit} className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Ticket QR Token</label>
          <Input
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Paste QR token here…"
            autoFocus
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={reset}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={!manualToken.trim()}>
              Check In
            </Button>
          </div>
        </form>
      )}

      {/* Validating */}
      {state === 'validating' && (
        <div className="text-center py-12 text-gray-500">
          <div className="w-8 h-8 border-2 border-[#3b5bdb] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          Validating ticket…
        </div>
      )}

      {/* Success */}
      {state === 'confirmed' && ticket && (
        <div className="rounded-2xl border-2 border-green-200 bg-green-50 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={32} className="text-green-600 shrink-0" />
            <div>
              <p className="text-lg font-bold text-green-800">Check-in Successful!</p>
              <p className="text-sm text-green-600">Member admitted</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 space-y-2.5 border border-green-100">
            <Row label="Ticket No" value={ticket.ticketNo} />
            {ticket.event && <Row label="Event" value={ticket.event.title} />}
            {ticket.ticketType && <Row label="Ticket Type" value={ticket.ticketType.name} />}
            {ticket.checkedInAt && <Row label="Checked In" value={formatDate(ticket.checkedInAt)} />}
          </div>

          <Button className="w-full flex items-center gap-2" onClick={reset}>
            <RotateCcw size={16} /> Scan Next Ticket
          </Button>
        </div>
      )}

      {/* Error / already used */}
      {state === 'error' && (
        <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <XCircle size={32} className="text-red-600 shrink-0" />
            <div>
              <p className="text-lg font-bold text-red-800">Check-in Failed</p>
              <p className="text-sm text-red-600">{errorMsg}</p>
            </div>
          </div>

          {ticket && (
            <div className="bg-white rounded-xl p-4 space-y-2.5 border border-red-100">
              <Row label="Ticket No" value={ticket.ticketNo} />
              {ticket.event && <Row label="Event" value={ticket.event.title} />}
              <Row label="Status" value={ticket.status} />
              {ticket.checkedInAt && <Row label="Checked In At" value={formatDate(ticket.checkedInAt)} />}
            </div>
          )}

          <Button className="w-full flex items-center gap-2" onClick={reset}>
            <RotateCcw size={16} /> Try Again
          </Button>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 font-medium text-right max-w-[200px]">{value}</span>
    </div>
  );
}
