import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Ticket, Calendar, MapPin, X, ChevronLeft, ChevronRight, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { getMyTickets } from '@/api/events';
import type { EventTicket, TicketStatus } from '@/types';
import { CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const PAGE_SIZE = 12;

const TICKET_STATUS: Record<TicketStatus, { label: string; icon: React.ReactNode; color: string }> = {
  valid:     { label: 'Valid',     icon: <CheckCircle2 size={14} />, color: 'text-green-600 bg-green-50' },
  used:      { label: 'Used',      icon: <CheckCircle2 size={14} />, color: 'text-gray-500 bg-gray-100' },
  cancelled: { label: 'Cancelled', icon: <XCircle size={14} />,      color: 'text-red-600 bg-red-50' },
};

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function MyTicketsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<EventTicket | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['myTickets', page],
    queryFn: () => getMyTickets({ page, size: PAGE_SIZE }),
  });

  const tickets = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Tickets</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your event tickets and admission passes</p>
      </div>

      {isLoading ? (
        <div className="text-center py-16 text-gray-400">Loading tickets…</div>
      ) : tickets.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Ticket size={40} className="mx-auto mb-3 opacity-40" />
          <p>No tickets yet</p>
          <button
            onClick={() => navigate('/dashboard/events')}
            className="mt-3 text-[#3b5bdb] text-sm hover:underline"
          >
            Browse events
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} onExpand={() => setSelected(ticket)} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
            <ChevronLeft size={16} />
          </Button>
          <span className="text-sm text-gray-600">{page} / {totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
            <ChevronRight size={16} />
          </Button>
        </div>
      )}

      {/* Expanded Ticket Modal */}
      {selected && (
        <TicketModal ticket={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

// ─── TicketCard (compact) ──────────────────────────────────────────────────────

function TicketCard({ ticket, onExpand }: { ticket: EventTicket; onExpand: () => void }) {
  const statusInfo = TICKET_STATUS[ticket.status] ?? TICKET_STATUS.valid;

  return (
    <div
      className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow group rounded-xl border border-gray-100 bg-white"
      onClick={onExpand}
    >
      {/* Event banner or gradient header */}
      <div className="h-24 bg-gradient-to-br from-[#3b5bdb] to-[#845ef7] relative overflow-hidden">
        {ticket.event?.bannerUrl ? (
          <img
            src={ticket.event.bannerUrl}
            alt={ticket.event.title}
            className="w-full h-full object-cover opacity-60"
          />
        ) : null}
        <div className="absolute inset-0 flex items-center justify-center">
          <Ticket size={28} className="text-white/70" />
        </div>
        {/* Status badge */}
        <div className={`absolute top-2 right-2 flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${statusInfo.color}`}>
          {statusInfo.icon} {statusInfo.label}
        </div>
      </div>

      <CardContent className="p-4 space-y-1.5">
        <p className="font-semibold text-gray-900 line-clamp-1 group-hover:text-[#3b5bdb] transition-colors">
          {ticket.event?.title ?? 'Event'}
        </p>
        {ticket.ticketType && (
          <p className="text-xs text-gray-500">{ticket.ticketType.name}</p>
        )}
        <p className="text-xs font-mono text-gray-400">{ticket.ticketNo}</p>
        {ticket.event?.startAt && (
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Calendar size={11} />
            {formatDate(ticket.event.startAt)}
          </div>
        )}
        {ticket.event?.location && (
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <MapPin size={11} />
            <span className="truncate">{ticket.event.location}</span>
          </div>
        )}
        <p className="text-xs text-[#3b5bdb] font-medium pt-1">Tap to view QR →</p>
      </CardContent>
    </div>
  );
}

// ─── TicketModal (full QR view) ────────────────────────────────────────────────

function TicketModal({ ticket, onClose }: { ticket: EventTicket; onClose: () => void }) {
  const statusInfo = TICKET_STATUS[ticket.status] ?? TICKET_STATUS.valid;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#3b5bdb] to-[#845ef7] p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white"
          >
            <X size={20} />
          </button>
          <p className="text-white/70 text-sm mb-1">Your Ticket</p>
          <h2 className="text-xl font-bold line-clamp-2">{ticket.event?.title ?? 'Event'}</h2>
          {ticket.ticketType && (
            <p className="text-white/80 text-sm mt-1">{ticket.ticketType.name}</p>
          )}
        </div>

        {/* QR code */}
        <div className="px-6 py-6 flex flex-col items-center gap-4">
          {ticket.status === 'valid' ? (
            <div className="bg-white p-3 rounded-2xl shadow-inner border-2 border-gray-100">
              <QRCodeSVG
                value={ticket.qrToken}
                size={180}
                level="H"
                includeMargin={false}
              />
            </div>
          ) : (
            <div className="w-[180px] h-[180px] flex items-center justify-center bg-gray-100 rounded-2xl">
              <div className={`flex flex-col items-center gap-2 ${statusInfo.color.split(' ')[0]}`}>
                {statusInfo.icon}
                <span className="text-sm font-medium">{statusInfo.label}</span>
              </div>
            </div>
          )}

          {/* Status */}
          <div className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full ${statusInfo.color}`}>
            {statusInfo.icon} {statusInfo.label}
          </div>
        </div>

        {/* Details */}
        <div className="px-6 pb-6 space-y-3 border-t border-dashed border-gray-200 pt-4">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Ticket No</span>
            <span className="font-mono font-medium text-gray-800">{ticket.ticketNo}</span>
          </div>

          {ticket.event?.startAt && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Date</span>
              <span className="text-gray-800">{formatDate(ticket.event.startAt)}</span>
            </div>
          )}

          {ticket.event?.location && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Location</span>
              <span className="text-gray-800 text-right max-w-[180px]">{ticket.event.location}</span>
            </div>
          )}

          {ticket.checkedInAt && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Checked in</span>
              <span className="text-gray-800">{formatDate(ticket.checkedInAt)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
