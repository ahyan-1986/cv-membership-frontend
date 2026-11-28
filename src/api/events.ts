import { api } from './client';
import type {
  Event,
  EventDetail,
  EventTicketType,
  EventTicket,
  Order,
  PurchaseTicketRequest,
  SaveTicketTypeRequest,
  CalendarEvent,
} from '@/types';

// ─── Events ───────────────────────────────────────────────────────────────────

export interface ListEventsParams {
  status?: string;
  page?: number;
  size?: number;
}

export interface ListEventsResponse {
  data: Event[];
  total: number;
  page: number;
  size: number;
}

export const listEvents = async (params?: ListEventsParams): Promise<ListEventsResponse> => {
  const res = await api.get('/api/member/event', { params });
  return res.data;
};

export interface GetCalendarEventsParams {
  startDate: string; // YYYY-MM-DD (backend parses as date-only)
  endDate: string;   // YYYY-MM-DD (backend parses as date-only)
  status?: string;
}

export const getCalendarEvents = async (params: GetCalendarEventsParams): Promise<CalendarEvent[]> => {
  const res = await api.get('/api/member/event/calendar', { params });
  return res.data.data;
};

export const getEvent = async (id: string): Promise<EventDetail> => {
  const res = await api.get(`/api/member/event/${id}`);
  return res.data.data;
};

export interface CreateEventPayload {
  title: string;
  description?: string;
  location?: string;
  startAt: string;
  endAt: string;
  maxCapacity?: number;
}

export const createEvent = async (payload: CreateEventPayload): Promise<Event> => {
  const res = await api.post('/api/member/event', payload);
  return res.data.data;
};

export const updateEvent = async (id: string, payload: Partial<CreateEventPayload>): Promise<Event> => {
  const res = await api.patch(`/api/member/event/${id}`, payload);
  return res.data.data;
};

export const uploadEventBanner = async (id: string, file: File): Promise<Event> => {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post(`/api/member/event/${id}/banner`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
};

export const publishEvent = async (id: string): Promise<Event> => {
  const res = await api.patch(`/api/member/event/${id}/publish`);
  return res.data.data;
};

export const cancelEvent = async (id: string): Promise<Event> => {
  const res = await api.patch(`/api/member/event/${id}/cancel`);
  return res.data.data;
};

export const endEvent = async (id: string): Promise<Event> => {
  const res = await api.patch(`/api/member/event/${id}/end`);
  return res.data.data;
};

export const deleteEvent = async (id: string): Promise<void> => {
  await api.delete(`/api/member/event/${id}`);
};

// ─── Ticket Types ─────────────────────────────────────────────────────────────

export const saveTicketType = async (
  eventId: string,
  payload: SaveTicketTypeRequest
): Promise<EventTicketType> => {
  const res = await api.post(`/api/member/event/${eventId}/ticket-type`, payload);
  return res.data.data;
};

export const deleteTicketType = async (ticketTypeId: string): Promise<void> => {
  await api.delete(`/api/member/event/ticket-type/${ticketTypeId}`);
};

// ─── Orders / Tickets ─────────────────────────────────────────────────────────

export interface PurchaseTicketResponse {
  order: Order;
  tickets: EventTicket[];
}

export const purchaseTicket = async (
  payload: PurchaseTicketRequest
): Promise<PurchaseTicketResponse> => {
  const res = await api.post('/api/member/order/purchase-ticket', payload);
  return res.data.data;
};

export interface ListTicketsResponse {
  data: EventTicket[];
  total: number;
  page: number;
  size: number;
}

export const getMyTickets = async (params?: { page?: number; size?: number }): Promise<ListTicketsResponse> => {
  const res = await api.get('/api/member/order/my-tickets', { params });
  return res.data;
};

export const getOrderDetail = async (orderId: string): Promise<Order> => {
  const res = await api.get(`/api/member/order/${orderId}`);
  return res.data.data;
};

export interface ValidateTicketResponse {
  data: EventTicket;
}

export const validateTicket = async (qrToken: string): Promise<EventTicket> => {
  const res = await api.post('/api/member/order/validate-ticket', { qrToken });
  return res.data.data;
};

export const checkInTicket = async (qrToken: string): Promise<EventTicket> => {
  const res = await api.post('/api/member/order/checkin', { qrToken });
  return res.data.data;
};

// ─── PayPal ───────────────────────────────────────────────────────────────────

export interface CreatePayPalOrderPayload {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  returnUrl: string;
  cancelUrl: string;
  voucherCode?: string;
}

export interface CreatePayPalOrderResult {
  paypalOrderId: string;
  approveUrl: string;
}

export const createPayPalOrder = async (payload: CreatePayPalOrderPayload): Promise<CreatePayPalOrderResult> => {
  const res = await api.post('/api/member/order/paypal/create', payload);
  return res.data.data as CreatePayPalOrderResult;
};

export interface CapturePayPalOrderPayload {
  paypalOrderId: string;
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  paymentMethod: 'online';
  voucherCode?: string;
}

export const capturePayPalOrder = async (payload: CapturePayPalOrderPayload): Promise<PurchaseTicketResponse> => {
  const res = await api.post('/api/member/order/paypal/capture', payload);
  return res.data.data;
};

// ─── My Orders ────────────────────────────────────────────────────────────────

export interface ListOrdersResponse {
  data: Order[];
  total: number;
  page: number;
  size: number;
}

export const getMyOrders = async (params?: { page?: number; size?: number }): Promise<ListOrdersResponse> => {
  const res = await api.get('/api/member/order/my-orders', { params });
  return res.data;
};

// ─── Admin: all orders in project ─────────────────────────────────────────────

export const getAllOrders = async (params?: { page?: number; size?: number }): Promise<ListOrdersResponse> => {
  const res = await api.get('/api/member/order/admin/list', { params });
  return res.data;
};

// ─── Admin: void (cancel) an order — NO automatic refund ─────────────────────

export const voidOrder = async (orderId: string): Promise<void> => {
  await api.patch(`/api/member/order/${orderId}/void`);
};

// ─── Admin: tickets by event ──────────────────────────────────────────────────

export interface ListEventTicketsResponse {
  data: EventTicket[];
  total: number;
  page: number;
  size: number;
  checkedIn: number;
  valid: number;
  cancelled: number;
}

export const getTicketsByEvent = async (
  eventId: string,
  params?: { page?: number; size?: number }
): Promise<ListEventTicketsResponse> => {
  const res = await api.get(`/api/member/event/${eventId}/tickets`, { params });
  return res.data;
};

// ─── Calendar Events ──────────────────────────────────────────────────────────

export interface CreateCalendarEventPayload {
  title: string;
  description?: string;
  location?: string;
  startAt: string; // ISO 8601 datetime
  endAt: string;   // ISO 8601 datetime
}

export interface UpdateCalendarEventPayload {
  title?: string;
  description?: string;
  location?: string;
  startAt?: string;
  endAt?: string;
}

export const createCalendarEvent = async (payload: CreateCalendarEventPayload): Promise<Event> => {
  const res = await api.post('/api/member/event/calendar', payload);
  return res.data;
};

export const updateCalendarEvent = async (id: string, payload: UpdateCalendarEventPayload): Promise<Event> => {
  const res = await api.put(`/api/member/event/calendar/${id}`, payload);
  return res.data;
};

export const deleteCalendarEvent = async (id: string): Promise<void> => {
  await api.delete(`/api/member/event/calendar/${id}`);
};

// ─── Calendar Notes ───────────────────────────────────────────────────────────

import type { CalendarNote } from '@/types';

export interface GetCalendarNotesParams {
  startDate: string; // ISO 8601 datetime (RFC3339)
  endDate: string;   // ISO 8601 datetime (RFC3339)
}

export const getCalendarNotes = async (params: GetCalendarNotesParams): Promise<CalendarNote[]> => {
  const res = await api.get('/api/member/calendar/notes', { params });
  return res.data.data;
};

export interface CreateCalendarNotePayload {
  title: string;
  description?: string;
  date: string; // ISO 8601 datetime
  color?: string;
}

export interface UpdateCalendarNotePayload {
  title?: string;
  description?: string;
  date?: string;
  color?: string;
}

export const createCalendarNote = async (payload: CreateCalendarNotePayload): Promise<CalendarNote> => {
  const res = await api.post('/api/member/calendar/notes', payload);
  return res.data;
};

export const updateCalendarNote = async (id: string, payload: UpdateCalendarNotePayload): Promise<CalendarNote> => {
  const res = await api.put(`/api/member/calendar/notes/${id}`, payload);
  return res.data;
};

export const deleteCalendarNote = async (id: string): Promise<void> => {
  await api.delete(`/api/member/calendar/notes/${id}`);
};
