import { api } from './client';
import type {
  MerchandiseProduct,
  MerchandiseOrderAdminView,
  PickingListItem,
  PackingOrder,
  MerchandiseFulfillment,
  PaymentMethod,
  ShippingAddress,
  Order,
} from '@/types';

export interface MerchandiseListParams {
  status?: string;
  search?: string;
  page?: number;
  size?: number;
}

export interface MerchandiseVariantInput {
  name: string;
  sku?: string;
  attributes?: Record<string, string>;
  imageUrl?: string;
  price: number;
  pointsPrice: number;
  earnPoints: number;
  stockOnHand: number;
  sortOrder?: number;
  isActive: boolean;
}

export interface CreateMerchandiseProductPayload {
  eventId?: string;
  title: string;
  description?: string;
  imageUrl?: string;
  category?: string;
  currency?: string;
  status?: 'draft' | 'published' | 'archived';
  paymentMethods?: string[];
  allowedWalletTypeIds?: string[];
  voucherEnabled?: boolean;
  visibleFrom?: string;
  visibleUntil?: string;
  variants: MerchandiseVariantInput[];
}

export interface PurchaseMerchandisePayload {
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
  paymentMethod: PaymentMethod;
  walletTypeId?: string;
  paymentRef?: string;
  notes?: string;
  shippingAddress?: ShippingAddress;
  voucherCode?: string;
}

export interface UpdateShippingPayload {
  shippingStatus: 'new' | 'picking' | 'packed' | 'shipped';
  trackingNumber?: string;
  courier?: string;
  notes?: string;
}

export interface PagedResponse<T> {
  data: T[];
  total: number;
  page: number;
  size: number;
}

export const listMerchandiseProducts = async (params?: MerchandiseListParams): Promise<PagedResponse<MerchandiseProduct>> => {
  const res = await api.get('/api/member/merchandise/products', { params });
  return res.data;
};

export const getMerchandiseProduct = async (id: string): Promise<MerchandiseProduct> => {
  const res = await api.get(`/api/member/merchandise/products/${id}`);
  return res.data.data;
};

export const createMerchandiseProduct = async (payload: CreateMerchandiseProductPayload): Promise<MerchandiseProduct> => {
  const res = await api.post('/api/member/merchandise/products', payload);
  return res.data.data;
};

export const updateMerchandiseProduct = async (id: string, payload: Partial<CreateMerchandiseProductPayload>): Promise<MerchandiseProduct> => {
  const res = await api.put(`/api/member/merchandise/products/${id}`, payload);
  return res.data.data;
};

export const uploadMerchandiseProductImage = async (id: string, file: File): Promise<MerchandiseProduct> => {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post(`/api/member/merchandise/products/${id}/image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
};

export const uploadMerchandiseVariantImage = async (productId: string, variantId: string, file: File): Promise<string> => {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post(`/api/member/merchandise/products/${productId}/variants/${variantId}/image`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.url as string;
};

export const purchaseMerchandise = async (payload: PurchaseMerchandisePayload): Promise<MerchandiseOrderAdminView> => {
  const res = await api.post('/api/member/merchandise/purchase', payload);
  return res.data.data;
};

export const getMyMerchandiseOrders = async (params?: { page?: number; size?: number }): Promise<PagedResponse<MerchandiseOrderAdminView>> => {
  const res = await api.get('/api/member/merchandise/orders/my', { params });
  return res.data;
};

export const getAdminMerchandiseOrders = async (params?: { page?: number; size?: number }): Promise<PagedResponse<MerchandiseOrderAdminView>> => {
  const res = await api.get('/api/member/merchandise/orders/admin', { params });
  return res.data;
};

export const updateMerchandiseShipping = async (orderId: string, payload: UpdateShippingPayload): Promise<MerchandiseFulfillment> => {
  const res = await api.patch(`/api/member/merchandise/orders/${orderId}/shipping`, payload);
  return res.data.data;
};

export const getMerchandisePickingList = async (): Promise<PickingListItem[]> => {
  const res = await api.get('/api/member/merchandise/picking-list');
  return res.data.data;
};

export const getMerchandisePackingOrders = async (): Promise<PackingOrder[]> => {
  const res = await api.get('/api/member/merchandise/packing-orders');
  return res.data.data;
};

// ─── PayPal ───────────────────────────────────────────────────────────────────

export interface CreateMerchandisePayPalOrderPayload {
  items: Array<{ variantId: string; quantity: number }>;
  returnUrl: string;
  cancelUrl: string;
  voucherCode?: string;
}

export interface CreateMerchandisePayPalOrderResult {
  paypalOrderId: string;
  approveUrl: string;
}

export const createMerchandisePayPalOrder = async (
  payload: CreateMerchandisePayPalOrderPayload
): Promise<CreateMerchandisePayPalOrderResult> => {
  const res = await api.post('/api/member/merchandise/paypal/create', payload);
  return res.data.data as CreateMerchandisePayPalOrderResult;
};

export interface CaptureMerchandisePayPalOrderPayload {
  paypalOrderId: string;
  items: Array<{ variantId: string; quantity: number }>;
  notes?: string;
  shippingAddress?: ShippingAddress;
  voucherCode?: string;
}

export const captureMerchandisePayPalOrder = async (
  payload: CaptureMerchandisePayPalOrderPayload
): Promise<Order> => {
  const res = await api.post('/api/member/merchandise/paypal/capture', payload);
  return res.data.data;
};
