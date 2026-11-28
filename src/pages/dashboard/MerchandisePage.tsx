import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Package,
  Plus,
  Pencil,
  ShoppingCart,
  Truck,
  ClipboardList,
  Box,
  X,
  Minus,
  Trash2,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  MapPin,
  BookOpen,
  Star,
  Printer,
  Tag,
  Check,
} from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { walletApi } from '@/api/wallet';
import { vouchersApi, type ValidateVoucherResponse } from '@/api/vouchers';
import {
  createMerchandiseProduct,
  getAdminMerchandiseOrders,
  getMerchandisePickingList,
  getMerchandisePackingOrders,
  getMyMerchandiseOrders,
  listMerchandiseProducts,
  purchaseMerchandise,
  uploadMerchandiseProductImage,
  uploadMerchandiseVariantImage,
  updateMerchandiseProduct,
  updateMerchandiseShipping,
  createMerchandisePayPalOrder,
  captureMerchandisePayPalOrder,
  type CreateMerchandiseProductPayload,
  type MerchandiseVariantInput,
  type PurchaseMerchandisePayload,
  type UpdateShippingPayload,
} from '@/api/merchandise';
import {
  listAddressBook,
  createAddressBook,
  updateAddressBook,
  deleteAddressBook,
  setDefaultAddress,
  type CreateAddressBookPayload,
} from '@/api/address';
import type {
  MerchandiseProduct,
  MerchandiseVariant,
  MerchandiseOrderAdminView,
  MerchandiseOrderItemView,
  PickingListItem,
  PackingOrder,
  PaymentMethod,
  ShippingAddress,
  ShippingStatus,
  AddressBook,
} from '@/types';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import PhoneInputWithPrefix from '@/components/ui/PhoneInputWithPrefix';
import { getApiErrorMessage } from '@/lib/apiError';

const SHIPPING_STATUSES: ShippingStatus[] = ['new', 'picking', 'packed', 'shipped'];

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseMethods(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseAttributes(raw: string): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function formatMoney(n: number, currency = 'MYR') {
  return `${currency} ${n.toFixed(2)}`;
}

function escapeHtml(input?: string): string {
  if (!input) return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printPackingSlips(orders: PackingOrder[]) {
  if (orders.length === 0) return;

  const sections = orders.map((po) => {
    const address = po.shippingAddress
      ? `${po.shippingAddress.addressLine1}${po.shippingAddress.addressLine2 ? `, ${po.shippingAddress.addressLine2}` : ''}, ${po.shippingAddress.city}, ${po.shippingAddress.state} ${po.shippingAddress.postcode}, ${po.shippingAddress.country}`
      : '';

    const itemsHtml = po.items.map((it) => `
      <tr>
        <td>${escapeHtml(it.productName)}</td>
        <td>${escapeHtml(it.variantName)}${it.sku ? ` · SKU: ${escapeHtml(it.sku)}` : ''}</td>
        <td class="right">${it.quantity}</td>
        <td class="right">${escapeHtml(formatMoney(it.unitPrice, it.currency))}</td>
        <td class="right">${escapeHtml(formatMoney(it.unitPrice * it.quantity, it.currency))}</td>
      </tr>
    `).join('');

    return `
      <section class="slip">
        <div class="head">
          <div>
            <div class="label">Order</div>
            <div class="order">#${escapeHtml(po.orderId.slice(0, 8).toUpperCase())}</div>
          </div>
          <div class="right">
            <span class="badge">${escapeHtml(po.shippingStatus)}</span>
          </div>
        </div>

        <div class="ship">
          <div class="label">Ship To</div>
          <div class="name">${escapeHtml(po.recipientName || '-')}</div>
          <div>${escapeHtml(po.phone || '')}</div>
          <div>${escapeHtml(address)}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Variant</th>
              <th class="right">Qty</th>
              <th class="right">Unit</th>
              <th class="right">Total</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>

        <div class="foot">
          ${po.fulfillment?.courier ? `<span>${escapeHtml(po.fulfillment.courier)}${po.fulfillment.trackingNumber ? ` — ${escapeHtml(po.fulfillment.trackingNumber)}` : ''}</span>` : '<span></span>'}
          <span>${new Date().toLocaleString()}</span>
        </div>
      </section>
    `;
  }).join('');

  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;

  win.document.write(`
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Packing Slip${orders.length > 1 ? 's' : ''}</title>
        <style>
          body { font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 24px; color: #111827; }
          .slip { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 18px; page-break-inside: avoid; }
          .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
          .label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: .06em; }
          .order { font-weight: 800; font-size: 16px; }
          .badge { background: #dbeafe; color: #1d4ed8; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: capitalize; }
          .ship { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; font-size: 13px; }
          .ship .name { font-weight: 700; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th, td { padding: 8px 6px; border-bottom: 1px solid #f1f5f9; text-align: left; }
          th { font-size: 12px; color: #64748b; font-weight: 600; }
          .right { text-align: right; }
          .foot { margin-top: 10px; font-size: 12px; color: #6b7280; display: flex; justify-content: space-between; }
          @media print { body { padding: 0; } .slip { margin-bottom: 12px; } }
        </style>
      </head>
      <body>${sections}</body>
    </html>
  `);

  win.document.close();
  win.focus();
  win.print();
  win.close();
}

async function compressImageFile(file: File, maxSide = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  if (file.size < 350 * 1024) return file;

  const srcUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to read image'));
    image.src = srcUrl;
  });

  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    URL.revokeObjectURL(srcUrl);
    return file;
  }
  ctx.drawImage(img, 0, 0, width, height);

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));
  URL.revokeObjectURL(srcUrl);
  if (!blob) return file;

  const extension = mime === 'image/png' ? 'png' : 'jpg';
  const nameWithoutExt = file.name.replace(/\.[^.]+$/, '');
  return new File([blob], `${nameWithoutExt}.${extension}`, { type: mime });
}

async function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  const srcUrl = URL.createObjectURL(file);
  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve({ width: image.width, height: image.height });
      image.onerror = () => reject(new Error('Failed to read image dimensions'));
      image.src = srcUrl;
    });
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

type Tab = 'catalog' | 'cart' | 'my-orders' | 'address-book' | 'manage-products' | 'fulfillment' | 'picking';

// ─── Cart Types ──────────────────────────────────────────────────────────────

type CartItem = {
  variantId: string;
  productId: string;
  productTitle: string;
  variantName: string;
  price: number;
  pointsPrice: number;
  currency: string;
  imageUrl: string;
  quantity: number;
  maxStock: number;
  paymentMethods: string[];
  allowedWalletTypeIds: string[];
  voucherEnabled: boolean;
};

type VariantForm = {
  name: string;
  sku: string;
  attributesText: string;
  imageUrl: string;
  imageFile: File | null;
  price: string;
  pointsPrice: string;
  earnPoints: string;
  stockOnHand: string;
  isActive: boolean;
};

type ProductForm = {
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  currency: string;
  status: 'draft' | 'published' | 'archived';
  paymentMethods: string[];
  allowedWalletTypeIds: string[];
  voucherEnabled: boolean;
  variants: VariantForm[];
};

const EMPTY_VARIANT: VariantForm = {
  name: '',
  sku: '',
  attributesText: '',
  imageUrl: '',
  imageFile: null,
  price: '',
  pointsPrice: '',
  earnPoints: '',
  stockOnHand: '',
  isActive: true,
};

const EMPTY_PRODUCT_FORM: ProductForm = {
  title: '',
  description: '',
  imageUrl: '',
  category: '',
  currency: '',
  status: 'draft',
  paymentMethods: ['online', 'wallet', 'points'],
  allowedWalletTypeIds: [],
  voucherEnabled: true,
  variants: [{ ...EMPTY_VARIANT }],
};

function ProductEditorModal({
  isOpen,
  onClose,
  onSubmit,
  initial,
  isSaving,
  walletTypes,
  saveError,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateMerchandiseProductPayload, imageFile: File | null, variantImageFiles: (File | null)[]) => void;
  initial?: MerchandiseProduct;
  isSaving: boolean;
  walletTypes: Array<{ id: string; name: string }>;
  saveError?: string;
}) {
  const { activeProject } = useProject();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [imageMeta, setImageMeta] = useState<{ width: number; height: number; sizeKB: number } | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [form, setForm] = useState<ProductForm>(() => {
    const defaultCurrency = activeProject?.defaultCurrency ?? 'MYR';
    if (!initial) return { ...EMPTY_PRODUCT_FORM, currency: defaultCurrency };
    return {
      title: initial.title,
      description: initial.description || '',
      imageUrl: initial.imageUrl || '',
      category: initial.category || '',
      currency: initial.currency || defaultCurrency,
      status: initial.status,
      paymentMethods: parseMethods(initial.paymentMethods),
      allowedWalletTypeIds: parseJsonArray(initial.allowedWalletTypeIds || '[]'),
      voucherEnabled: initial.voucherEnabled ?? true,
      variants: (initial.variants ?? []).map((v) => ({
        name: v.name,
        sku: v.sku || '',
        attributesText: Object.entries(parseAttributes(v.attributes))
          .map(([k, val]) => `${k}=${val}`)
          .join(', '),
        imageUrl: v.imageUrl || '',
        imageFile: null,
        price: v.price ? String(v.price) : '',
        pointsPrice: v.pointsPrice ? String(v.pointsPrice) : '',
        earnPoints: v.earnPoints ? String(v.earnPoints) : '',
        stockOnHand: v.stockOnHand ? String(v.stockOnHand) : '',
        isActive: v.isActive,
      })),
    };
  });

  if (!isOpen) return null;

  const setImage = async (rawFile: File) => {
    setIsCompressingImage(true);
    try {
      const compressed = await compressImageFile(rawFile);
      const dims = await getImageDimensions(compressed);
      setImageFile(compressed);
      setImageMeta({
        width: dims.width,
        height: dims.height,
        sizeKB: Math.round(compressed.size / 1024),
      });
      setImagePreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(compressed);
      });
    } finally {
      setIsCompressingImage(false);
    }
  };

  const toggleMethod = (method: string) => {
    setForm((f) => {
      const exists = f.paymentMethods.includes(method);
      return {
        ...f,
        paymentMethods: exists
          ? f.paymentMethods.filter((m) => m !== method)
          : [...f.paymentMethods, method],
      };
    });
  };

  const addVariant = () => {
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { ...EMPTY_VARIANT }],
    }));
  };

  const removeVariant = (idx: number) => {
    setForm((f) => ({
      ...f,
      variants: f.variants.filter((_, i) => i !== idx),
    }));
  };

  const toAttributes = (attributesText: string): Record<string, string> => {
    const map: Record<string, string> = {};
    if (!attributesText.trim()) return map;
    attributesText.split(',').forEach((chunk) => {
      const [k, v] = chunk.split('=').map((x) => x.trim());
      if (k && v) map[k] = v;
    });
    return map;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const variants: MerchandiseVariantInput[] = form.variants
      .filter((v) => v.name.trim() !== '')
      .map((v, idx) => ({
        name: v.name,
        sku: v.sku,
        attributes: toAttributes(v.attributesText),
        imageUrl: v.imageUrl || undefined,
        price: Number(v.price) || 0,
        pointsPrice: Number(v.pointsPrice) || 0,
        earnPoints: Number(v.earnPoints) || 0,
        stockOnHand: Number(v.stockOnHand) || 0,
        sortOrder: idx,
        isActive: v.isActive,
      }));

    const variantImageFiles = form.variants
      .filter((v) => v.name.trim() !== '')
      .map((v) => v.imageFile);

    onSubmit({
      title: form.title,
      description: form.description,
      imageUrl: form.imageUrl,
      category: form.category,
      currency: form.currency || activeProject?.defaultCurrency || 'MYR',
      status: form.status,
      paymentMethods: form.paymentMethods,
      allowedWalletTypeIds: form.allowedWalletTypeIds,
      voucherEnabled: form.voucherEnabled,
      variants,
    }, imageFile, variantImageFiles);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="font-semibold text-lg">{initial ? 'Edit Product' : 'New Product'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
              >
                <option value="MYR">MYR — Malaysian Ringgit</option>
                <option value="USD">USD — US Dollar</option>
                <option value="SGD">SGD — Singapore Dollar</option>
                <option value="IDR">IDR — Indonesian Rupiah</option>
                <option value="THB">THB — Thai Baht</option>
                <option value="PHP">PHP — Philippine Peso</option>
                <option value="AUD">AUD — Australian Dollar</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="EUR">EUR — Euro</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
              <input
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                placeholder="https://..."
              />
              <p className="text-[11px] text-gray-400 mt-1">Optional fallback URL</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Upload Image (S3)</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void setImage(f);
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void setImage(f);
                }}
                className={`w-full border rounded-lg px-4 py-5 text-left transition ${
                  isDragOver
                    ? 'border-[#3b5bdb] bg-[#eef2ff]'
                    : 'border-dashed border-gray-300 hover:border-[#3b5bdb]'
                }`}
              >
                <div className="text-sm font-medium text-gray-700">
                  {isCompressingImage ? 'Optimizing image...' : 'Drop image here or click to browse'}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Image will be optimized before upload to S3
                </div>
                {imageFile && !isCompressingImage && (
                  <div className="text-xs text-green-600 mt-2">
                    Ready: {imageFile.name} ({Math.round(imageFile.size / 1024)} KB)
                  </div>
                )}
                {imageMeta && !isCompressingImage && (
                  <div className="text-xs text-gray-500 mt-1">
                    {imageMeta.width} x {imageMeta.height} px • {imageMeta.sizeKB} KB
                  </div>
                )}
              </button>
              {imagePreviewUrl && (
                <img src={imagePreviewUrl} alt="preview" className="mt-2 h-20 w-20 object-cover rounded-lg border border-gray-200" />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProductForm['status'] })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Payment Methods</label>
            <div className="flex flex-wrap gap-2">
              {['online', 'wallet', 'points'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleMethod(m)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition ${
                    form.paymentMethods.includes(m)
                      ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                      : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {form.paymentMethods.includes('wallet') && walletTypes.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Allowed Wallet Types
                <span className="text-gray-400 font-normal ml-1 text-xs">(leave empty to allow all)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {walletTypes.map((wt) => {
                  const selected = form.allowedWalletTypeIds.includes(wt.id);
                  return (
                    <button
                      key={wt.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          allowedWalletTypeIds: selected
                            ? f.allowedWalletTypeIds.filter((id) => id !== wt.id)
                            : [...f.allowedWalletTypeIds, wt.id],
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-sm border transition ${
                        selected
                          ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                          : 'bg-white text-gray-600 border-gray-200'
                      }`}
                    >
                      {wt.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Voucher Acceptance */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, voucherEnabled: !f.voucherEnabled }))}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                form.voucherEnabled ? 'bg-[#3b5bdb]' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  form.voucherEnabled ? 'translate-x-[18px]' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className="text-sm font-medium text-gray-700">Accept Voucher</span>
            <span className="text-xs text-gray-400">
              {form.voucherEnabled ? 'Vouchers can be applied at checkout' : 'No vouchers allowed'}
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-gray-900">Variants</h3>
              <Button type="button" size="sm" variant="outline" onClick={addVariant}>
                <Plus size={14} /> Add Variant
              </Button>
            </div>

            {form.variants.map((variant, idx) => (
              <div key={idx} className="border border-gray-100 rounded-xl p-4 space-y-3 bg-gray-50/50">
                <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Variant {idx + 1}</span>
                  {form.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="ml-auto text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Name *</label>
                    <input
                      placeholder="e.g. Size M / Red"
                      value={variant.name}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">SKU</label>
                    <input
                      placeholder="SKU (optional)"
                      value={variant.sku}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], sku: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Attributes</label>
                  <input
                    placeholder="e.g. size=M, color=Red"
                    value={variant.attributesText}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], attributesText: e.target.value };
                      setForm({ ...form, variants: next });
                    }}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Variant Image</label>
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <input
                        placeholder="https://... (optional URL)"
                        value={variant.imageUrl}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...next[idx], imageUrl: e.target.value };
                          setForm({ ...form, variants: next });
                        }}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <label className="shrink-0 cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const compressed = await compressImageFile(f);
                          const objectUrl = URL.createObjectURL(compressed);
                          const next = [...form.variants];
                          next[idx] = { ...next[idx], imageFile: compressed, imageUrl: objectUrl };
                          setForm({ ...form, variants: next });
                        }}
                      />
                      <span className="inline-flex items-center gap-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 transition">
                        Upload
                      </span>
                    </label>
                  </div>
                  {(variant.imageUrl || variant.imageFile) && (
                    <img
                      src={variant.imageUrl}
                      alt="variant preview"
                      className="mt-2 h-14 w-14 object-cover rounded-lg border border-gray-200"
                    />
                  )}
                </div>
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 mb-1">
                      Price
                      <select
                        value={form.currency || activeProject?.defaultCurrency || 'MYR'}
                        onChange={(e) => setForm({ ...form, currency: e.target.value })}
                        className="border-0 bg-transparent text-xs font-medium text-gray-600 p-0 cursor-pointer focus:outline-none"
                      >
                        <option value="MYR">MYR</option>
                        <option value="USD">USD</option>
                        <option value="SGD">SGD</option>
                        <option value="IDR">IDR</option>
                        <option value="THB">THB</option>
                        <option value="PHP">PHP</option>
                        <option value="AUD">AUD</option>
                        <option value="GBP">GBP</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={variant.price}
                      onChange={(e) => {
                        const next = [...form.variants];
                        const v = e.target.value;
                        if (/^\d*\.?\d*$/.test(v)) next[idx] = { ...next[idx], price: v };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Redeem Pts</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={variant.pointsPrice}
                      onChange={(e) => {
                        const next = [...form.variants];
                        const v = e.target.value;
                        if (/^\d*$/.test(v)) next[idx] = { ...next[idx], pointsPrice: v };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Earn Pts</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={variant.earnPoints}
                      onChange={(e) => {
                        const next = [...form.variants];
                        const v = e.target.value;
                        if (/^\d*$/.test(v)) next[idx] = { ...next[idx], earnPoints: v };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Stock</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={variant.stockOnHand}
                      onChange={(e) => {
                        const next = [...form.variants];
                        const v = e.target.value;
                        if (/^\d*$/.test(v)) next[idx] = { ...next[idx], stockOnHand: v };
                        setForm({ ...form, variants: next });
                      }}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <label className="text-sm text-gray-600 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={variant.isActive}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], isActive: e.target.checked };
                      setForm({ ...form, variants: next });
                    }}
                  />
                  Active
                </label>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Product'}</Button>
          </div>
          {saveError && (
            saveError.startsWith('SUBSCRIPTION_EXPIRED:') ? (
              <div className="flex items-start gap-2 mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                <span className="font-semibold">Subscription expired — </span>
                {saveError.replace('SUBSCRIPTION_EXPIRED: ', '')}{' '}
                <a href="/dashboard/settings?section=subscription" className="underline font-semibold ml-1">Renew now</a>
              </div>
            ) : (
              <p className="text-sm text-red-500 mt-3">{saveError}</p>
            )
          )}
        </form>
      </div>
    </div>
  );
}

// ─── Address Book Tab ─────────────────────────────────────────────────────────

function AddressBookTab({
  addresses,
  isLoading,
  onRefresh,
}: {
  addresses: AddressBook[];
  isLoading: boolean;
  onRefresh: () => void;
}) {
  const qc = useQueryClient();
  const { activeProject } = useProject();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AddressBook | null>(null);
  const [form, setForm] = useState<CreateAddressBookPayload>({
    label: '',
    recipientName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postcode: '',
    country: 'Malaysia',
    isDefault: false,
  });

  const resetForm = () => {
    setForm({ label: '', recipientName: '', phone: '', addressLine1: '', addressLine2: '', city: '', state: '', postcode: '', country: 'Malaysia', isDefault: false });
    setEditing(null);
    setShowForm(false);
  };

  const saveMut = useMutation({
    mutationFn: async (payload: CreateAddressBookPayload) => {
      if (editing) {
        return updateAddressBook(editing.id, payload);
      }
      return createAddressBook(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['address-book', activeProject?.id] });
      onRefresh();
      resetForm();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteAddressBook(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['address-book', activeProject?.id] });
      onRefresh();
    },
  });

  const defaultMut = useMutation({
    mutationFn: (id: string) => setDefaultAddress(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['address-book', activeProject?.id] });
      onRefresh();
    },
  });

  const startEdit = (a: AddressBook) => {
    setEditing(a);
    setForm({
      label: a.label,
      recipientName: a.recipientName,
      phone: a.phone,
      addressLine1: a.addressLine1,
      addressLine2: a.addressLine2 ?? '',
      city: a.city,
      state: a.state,
      postcode: a.postcode,
      country: a.country,
      isDefault: a.isDefault,
    });
    setShowForm(true);
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
          <BookOpen size={16} className="text-[#3b5bdb]" /> My Address Book
        </h2>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus size={14} /> Add Address
        </Button>
      </div>

      {isLoading ? (
        <div className="text-sm text-gray-400 py-8 text-center">Loading...</div>
      ) : addresses.length === 0 && !showForm ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400">
          <MapPin size={32} className="mx-auto mb-2 opacity-30" />
          <p className="font-medium">No saved addresses</p>
          <p className="text-sm mt-1">Add an address to speed up checkout</p>
        </div>
      ) : (
        <div className="space-y-3">
          {addresses.map((a) => (
            <div key={a.id} className={`bg-white border rounded-xl p-4 ${a.isDefault ? 'border-[#3b5bdb] bg-[#eef2ff]/30' : 'border-gray-100'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {a.label && <span className="text-xs font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md">{a.label}</span>}
                    {a.isDefault && (
                      <span className="text-xs font-semibold bg-[#3b5bdb] text-white px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Star size={9} className="fill-white" /> Default
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-gray-900">{a.recipientName}</div>
                  <div className="text-xs text-gray-500">{a.phone}</div>
                  <div className="text-xs text-gray-600 mt-1">
                    {a.addressLine1}{a.addressLine2 ? `, ${a.addressLine2}` : ''}, {a.city}{a.state ? `, ${a.state}` : ''} {a.postcode}, {a.country}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!a.isDefault && (
                    <button
                      onClick={() => defaultMut.mutate(a.id)}
                      disabled={defaultMut.isPending}
                      title="Set as default"
                      className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-amber-50 hover:text-amber-500 flex items-center justify-center text-gray-400 transition"
                    >
                      <Star size={13} />
                    </button>
                  )}
                  <button
                    onClick={() => startEdit(a)}
                    className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={() => { if (confirm('Delete this address?')) deleteMut.mutate(a.id); }}
                    disabled={deleteMut.isPending}
                    className="w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 flex items-center justify-center text-red-400 transition"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">{editing ? 'Edit Address' : 'New Address'}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate(form);
            }}
            className="space-y-3"
          >
            <input
              placeholder="Label (e.g. Home, Office)"
              value={form.label ?? ''}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <input
              placeholder="Recipient Name *"
              required
              value={form.recipientName}
              onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <PhoneInputWithPrefix
              value={form.phone}
              onChange={(value) => setForm({ ...form, phone: value })}
              defaultCountryCode={activeProject?.defaultCountry}
              placeholder="123456789"
              selectClassName="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
              inputClassName="flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <input
              placeholder="Address Line 1 *"
              required
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <input
              placeholder="Address Line 2 (optional)"
              value={form.addressLine2 ?? ''}
              onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                placeholder="City *"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
              <input
                placeholder="State"
                value={form.state ?? ''}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
              <input
                placeholder="Postcode"
                value={form.postcode ?? ''}
                onChange={(e) => setForm({ ...form, postcode: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <input
              placeholder="Country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={form.isDefault ?? false}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              />
              Set as default address
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>Cancel</Button>
              <Button type="submit" size="sm" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Address'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ─── Product Detail Modal (multi-variant buy now) ────────────────────────────

function ProductDetailModal({
  product,
  cart,
  onAdd,
  onUpdateQty,
  onClose,
  onViewCart,
  currencyError,
}: {
  product: MerchandiseProduct;
  cart: CartItem[];
  onAdd: (variant: MerchandiseVariant) => void;
  onUpdateQty: (variantId: string, delta: number) => void;
  onClose: () => void;
  onViewCart: () => void;
  currencyError?: string;
}) {
  const activeVariants = (product.variants ?? []).filter((v) => v.isActive);
  const [heroImage, setHeroImage] = useState<string>(product.imageUrl || '');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="font-semibold text-lg text-gray-900 truncate pr-4">{product.title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 shrink-0"><X size={20} /></button>
        </div>

        <div className="p-6 space-y-5">
          {/* Product image + description */}
          {(heroImage || product.imageUrl) && (
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-gray-100">
              <img src={heroImage || product.imageUrl} alt={product.title} className="w-full h-full object-cover" />
            </div>
          )}
          {product.description && (
            <p className="text-sm text-gray-600 leading-relaxed">{product.description}</p>
          )}

          {/* Variants */}
          <div className="space-y-3">
            {currencyError && (
              <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2">
                <span className="shrink-0 mt-0.5">⚠️</span>
                <span>{currencyError}</span>
              </div>
            )}
            <div className="text-sm font-semibold text-gray-700">Select Variant</div>
            {activeVariants.map((v) => {
              const inCart = cart.find((c) => c.variantId === v.id)?.quantity ?? 0;
              return (
                <div
                  key={v.id}
                  onClick={() => setHeroImage(v.imageUrl || product.imageUrl || '')}
                  className={`flex items-center gap-3 border rounded-xl px-4 py-3 transition cursor-pointer ${
                    v.stockOnHand === 0 ? 'opacity-50' : 'hover:border-[#3b5bdb]'
                  } ${inCart > 0 ? 'border-[#3b5bdb] bg-[#eef2ff]' : 'border-gray-200'}`}
                >
                  {/* Variant image / placeholder */}
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                    {(v.imageUrl || product.imageUrl) ? (
                      <img
                        src={v.imageUrl || product.imageUrl}
                        alt={v.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-200">
                        <Package size={18} />
                      </div>
                    )}
                  </div>

                  {/* Variant info */}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900">{v.name}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
                      <span className="font-semibold text-[#e03131]">{formatMoney(v.price, product.currency)}</span>
                      {v.pointsPrice > 0 && <span className="text-gray-400">· {v.pointsPrice} pts</span>}
                    </div>
                    {v.stockOnHand === 0 && (
                      <span className="text-[11px] text-red-400 font-medium">Out of stock</span>
                    )}
                  </div>

                  {/* Add / qty controls */}
                  {v.stockOnHand === 0 ? (
                    <span className="text-xs text-gray-400 italic shrink-0">Out</span>
                  ) : inCart === 0 ? (
                    <button
                      onClick={() => onAdd(v)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3b5bdb] text-white text-xs font-semibold hover:bg-[#2f4ac4] transition shrink-0"
                    >
                      <Plus size={12} /> Add
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => onUpdateQty(v.id, -1)} className="w-7 h-7 rounded-lg bg-gray-100 border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-200"><Minus size={12} /></button>
                      <span className="text-sm font-bold text-[#3b5bdb] w-5 text-center">{inCart}</span>
                      <button onClick={() => onUpdateQty(v.id, +1)} disabled={inCart >= v.stockOnHand} className="w-7 h-7 rounded-lg bg-gray-100 border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-200 disabled:opacity-40"><Plus size={12} /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Close</Button>
            <Button
              type="button"
              onClick={onViewCart}
              disabled={cart.filter((c) => activeVariants.some((v) => v.id === c.variantId)).length === 0}
            >
              <ShoppingCart size={14} /> View Cart
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Cart Checkout Modal ─────────────────────────────────────────────────────

function CartCheckoutModal({
  cart,
  walletTypes,
  savedAddresses,
  defaultCountryCode,
  onClose,
  onSubmitDirect,
  onPayPal,
  onSaveAddress,
  isSubmitting,
  isPayPalPending,
  submitError,
}: {
  cart: CartItem[];
  walletTypes: Array<{ id: string; name: string }>;
  savedAddresses: AddressBook[];
  defaultCountryCode?: string;
  onClose: () => void;
  onSubmitDirect: (payload: PurchaseMerchandisePayload) => void;
  onPayPal: (shippingAddress?: ShippingAddress, voucherCode?: string) => void;
  onSaveAddress: (addr: ShippingAddress) => void;
  isSubmitting: boolean;
  isPayPalPending: boolean;
  submitError?: string;
}) {
  // Determine common payment methods (intersection across cart items)
  const commonMethods = useMemo(() => {
    if (cart.length === 0) return ['online', 'wallet', 'points'];
    return cart.reduce<string[]>((acc, item) => {
      if (acc.length === 0) return item.paymentMethods;
      return acc.filter((m) => item.paymentMethods.includes(m));
    }, []);
  }, [cart]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    (commonMethods[0] as PaymentMethod) || 'online'
  );
  const [walletTypeId, setWalletTypeId] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucher, setVoucher] = useState<ValidateVoucherResponse | null>(null);
  const [voucherError, setVoucherError] = useState('');
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [shippingAddr, setShippingAddr] = useState<ShippingAddress>(() => {
    const def = savedAddresses.find((a) => a.isDefault);
    if (def) {
      return {
        recipientName: def.recipientName,
        phone: def.phone,
        addressLine1: def.addressLine1,
        addressLine2: def.addressLine2 ?? '',
        city: def.city,
        state: def.state,
        postcode: def.postcode,
        country: def.country,
      };
    }
    return { recipientName: '', phone: '', addressLine1: '', addressLine2: '', city: '', state: '', postcode: '', country: 'Malaysia' };
  });
  const [showAddrChooser, setShowAddrChooser] = useState(false);
  const [saveToBook, setSaveToBook] = useState(savedAddresses.length === 0);

  // Wallet types allowed for this cart (intersection of each product's allowed wallet types)
  const filteredWalletTypes = useMemo(() => {
    const restrictions = cart.map((item) => item.allowedWalletTypeIds);
    const allUnrestricted = restrictions.every((ids) => ids.length === 0);
    if (allUnrestricted) return walletTypes;
    const allowedSets = restrictions.map((ids) => (ids.length === 0 ? walletTypes.map((w) => w.id) : ids));
    const intersection = allowedSets.reduce((acc, ids) => acc.filter((id) => ids.includes(id)));
    return walletTypes.filter((w) => intersection.includes(w.id));
  }, [cart, walletTypes]);

  const totalMyr = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const totalPts = cart.reduce((sum, i) => sum + i.pointsPrice * i.quantity, 0);
  const voucherDiscount = voucher && paymentMethod !== 'points' ? voucher.discountAmount : 0;
  const finalMyr = Math.max(0, totalMyr - voucherDiscount);

  // Only show voucher if ALL items in cart have voucherEnabled=true
  const cartAllowsVoucher = cart.every((i) => i.voucherEnabled !== false);

  async function handleApplyVoucher() {
    if (!voucherCode.trim()) return;
    setVoucherError('');
    setVoucher(null);
    setApplyingVoucher(true);
    try {
      const res = await vouchersApi.validate({
        code: voucherCode.trim().toUpperCase(),
        orderAmount: totalMyr,
        applicableTo: 'MERCHANDISE',
      });
      if (res.valid) {
        setVoucher(res);
      } else {
        setVoucherError(res.message);
      }
    } catch (e) {
      setVoucherError(getApiErrorMessage(e, 'Failed to validate voucher'));
    } finally {
      setApplyingVoucher(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (saveToBook && savedAddresses.length === 0 && shippingAddr.recipientName) {
      onSaveAddress(shippingAddr);
    }
    if (paymentMethod === 'online') {
      const vc = voucher ? voucherCode.trim().toUpperCase() : undefined;
      onPayPal(shippingAddr.recipientName ? shippingAddr : undefined, vc);
      return;
    }
    onSubmitDirect({
      items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      paymentMethod,
      walletTypeId: paymentMethod === 'wallet' ? walletTypeId : undefined,
      shippingAddress: shippingAddr.recipientName ? shippingAddr : undefined,
      voucherCode: voucher ? voucherCode.trim().toUpperCase() : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="font-semibold text-lg text-gray-900 flex items-center gap-2">
            <ShoppingCart size={18} className="text-[#3b5bdb]" /> Checkout
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-5">
          {/* Cart items */}
          <div className="space-y-2">
            {cart.map((item) => (
              <div key={item.variantId} className="flex items-center gap-3 border border-gray-100 rounded-xl p-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.productTitle} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300">
                      <Package size={20} />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{item.productTitle}</div>
                  <div className="text-xs text-gray-500">{item.variantName} × {item.quantity}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold text-gray-900">{formatMoney(item.price * item.quantity, item.currency)}</div>
                  <div className="text-xs text-gray-400">{item.pointsPrice * item.quantity} pts</div>
                </div>
              </div>
            ))}
          </div>

          {/* Voucher code — only for cart items that allow vouchers, and not points */}
          {cartAllowsVoucher && paymentMethod !== 'points' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Tag size={13} className="text-indigo-500" /> Voucher Code
              </label>
              <div className="flex gap-2">
                <input
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.replace(/\s/g, '').toUpperCase());
                    setVoucher(null);
                    setVoucherError('');
                  }}
                  placeholder="Enter voucher code"
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#3b5bdb]/30"
                />
                <button
                  type="button"
                  onClick={handleApplyVoucher}
                  disabled={!voucherCode.trim() || applyingVoucher}
                  className="px-3 py-2 rounded-lg text-sm font-medium bg-[#3b5bdb] text-white hover:bg-[#2f4cc7] disabled:opacity-50 transition-colors"
                >
                  {applyingVoucher ? '…' : 'Apply'}
                </button>
              </div>
              {voucherError && <p className="text-xs text-red-500 mt-1">{voucherError}</p>}
              {voucher && (
                <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                  <Check size={12} /> Voucher applied — you save {formatMoney(voucher.discountAmount, cart[0]?.currency)}
                </p>
              )}
            </div>
          )}

          {/* Total */}
          <div className="bg-gray-50 rounded-xl px-4 py-3 space-y-1">
            {voucher && voucherDiscount > 0 && (
              <div className="flex justify-between text-sm text-gray-500">
                <span>Subtotal</span>
                <span>{formatMoney(totalMyr, cart[0]?.currency)}</span>
              </div>
            )}
            {voucher && voucherDiscount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Voucher discount</span>
                <span>− {formatMoney(voucherDiscount, cart[0]?.currency)}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-700">Total</span>
              <div className="text-right">
                <div className="text-base font-bold text-gray-900">{formatMoney(finalMyr, cart[0]?.currency)}</div>
                <div className="text-xs text-gray-400">{totalPts} pts</div>
              </div>
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
            <div className="flex flex-wrap gap-2">
              {commonMethods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m as PaymentMethod)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
                    paymentMethod === m
                      ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {m === 'online' ? 'Online (PayPal)' : m === 'wallet' ? 'Wallet' : 'Points'}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'wallet' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Wallet</label>
              <select
                required
                value={walletTypeId}
                onChange={(e) => setWalletTypeId(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">Select wallet</option>
                {filteredWalletTypes.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              {filteredWalletTypes.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">No compatible wallet types for this order.</p>
              )}
            </div>
          )}

          {/* Shipping Address */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                <MapPin size={14} className="text-[#3b5bdb]" /> Shipping Address
              </label>
              {savedAddresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddrChooser(true)}
                  className="flex items-center gap-1 text-xs text-[#3b5bdb] hover:underline"
                >
                  <BookOpen size={12} /> Address Book
                </button>
              )}
            </div>
            {showAddrChooser && (
              <div className="mb-3 border border-gray-100 rounded-xl overflow-hidden">
                {savedAddresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setShippingAddr({
                        recipientName: a.recipientName,
                        phone: a.phone,
                        addressLine1: a.addressLine1,
                        addressLine2: a.addressLine2 ?? '',
                        city: a.city,
                        state: a.state,
                        postcode: a.postcode,
                        country: a.country,
                      });
                      setShowAddrChooser(false);
                    }}
                    className="w-full text-left px-3 py-2.5 hover:bg-gray-50 border-b border-gray-50 last:border-0 flex items-start gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-gray-800 flex items-center gap-1">
                        {a.label || a.recipientName}
                        {a.isDefault && <Star size={10} className="text-amber-400 fill-amber-400" />}
                      </div>
                      <div className="text-[11px] text-gray-500 truncate">{a.addressLine1}, {a.city}</div>
                    </div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowAddrChooser(false)}
                  className="w-full px-3 py-2 text-xs text-gray-400 hover:bg-gray-50 text-center"
                >
                  Cancel
                </button>
              </div>
            )}
            <div className="space-y-2">
              <input
                    placeholder="Recipient Name *"
                    required
                    value={shippingAddr.recipientName}
                    onChange={(e) => setShippingAddr({ ...shippingAddr, recipientName: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
              <PhoneInputWithPrefix
                    value={shippingAddr.phone}
                    onChange={(value) => setShippingAddr({ ...shippingAddr, phone: value })}
                    defaultCountryCode={defaultCountryCode}
                    placeholder="123456789"
                    selectClassName="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                    inputClassName="flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
              <input
                placeholder="Address Line 1 *"
                required
                value={shippingAddr.addressLine1}
                onChange={(e) => setShippingAddr({ ...shippingAddr, addressLine1: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
              <input
                placeholder="Address Line 2 (optional)"
                value={shippingAddr.addressLine2 ?? ''}
                onChange={(e) => setShippingAddr({ ...shippingAddr, addressLine2: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder="City *"
                  required
                  value={shippingAddr.city}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, city: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  placeholder="State"
                  value={shippingAddr.state}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, state: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  placeholder="Postcode"
                  value={shippingAddr.postcode}
                  onChange={(e) => setShippingAddr({ ...shippingAddr, postcode: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="Country"
                value={shippingAddr.country}
                onChange={(e) => setShippingAddr({ ...shippingAddr, country: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            {/* Save to address book: shown only when address book is empty */}
            {savedAddresses.length === 0 && (
              <label className="flex items-center gap-2 mt-2 text-sm text-gray-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToBook}
                  onChange={(e) => setSaveToBook(e.target.checked)}
                  className="w-4 h-4 accent-[#3b5bdb]"
                />
                Save this address to my address book
              </label>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            {paymentMethod === 'online' ? (
              <button
                type="submit"
                disabled={isPayPalPending}
                className="flex items-center gap-2 bg-[#0070ba] hover:bg-[#005ea6] text-white font-semibold px-5 py-2 rounded-xl text-sm transition disabled:opacity-60"
              >
                <CreditCard size={16} />
                {isPayPalPending ? 'Redirecting…' : 'Pay with PayPal'}
              </button>
            ) : (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Processing...' : 'Place Order'}
              </Button>
            )}
            {submitError && (
              <p className="flex items-center gap-1.5 text-sm text-red-600 mt-2">
                <AlertCircle size={14} /> {submitError}
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function MerchandiseReceiptModal({ order, productName, onClose }: {
  order: MerchandiseOrderAdminView;
  productName: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function handlePrint() {
    const content = ref.current?.innerHTML;
    if (!content) return;
    const win = window.open('', '_blank', 'width=520,height=700');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Receipt – ${order.order.id.slice(0, 8).toUpperCase()}</title>
          <style>
            body { font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif; padding: 32px; color: #111; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            .sub { color: #666; font-size: 13px; margin-bottom: 24px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th { text-align: left; color: #888; font-weight: normal; padding: 4px 0; border-bottom: 1px solid #eee; }
            td { padding: 6px 0; border-bottom: 1px solid #f5f5f5; }
            .total-row td { font-weight: 600; border-top: 2px solid #eee; border-bottom: none; padding-top: 10px; }
            .badge { display: inline-block; padding: 2px 10px; border-radius: 99px; font-size: 12px; background: #d1fae5; color: #065f46; }
          </style>
        </head>
        <body>${content}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  }

  const items = order.merchandiseItems ?? [];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-semibold">Receipt</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {/* Printable area */}
        <div ref={ref} className="p-6 space-y-6">
          <div>
            <h1 className="text-lg font-bold text-gray-900">{productName}</h1>
            <p className="text-sm text-gray-500">Order #{order.order.id.slice(0, 8).toUpperCase()}</p>
            <p className="text-xs text-gray-400 mt-0.5">{new Date(order.order.createdAt).toLocaleString()}</p>
          </div>

          {/* Status + payment method */}
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              order.order.status === 'paid' ? 'bg-green-100 text-green-700' :
              order.order.status === 'pending' ? 'bg-amber-100 text-amber-700' :
              'bg-gray-100 text-gray-500'
            }`}>
              {order.order.status}
            </span>
            <span className="text-xs text-gray-500 capitalize">
              {order.order.paymentMethod === 'points' ? 'Points' : order.order.paymentMethod}
            </span>
          </div>

          {/* Items */}
          {items.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs text-gray-400 font-normal pb-2">Item</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Qty</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Unit</th>
                  <th className="text-right text-xs text-gray-400 font-normal pb-2">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 text-gray-700">
                      <div className="font-medium">{item.productName}</div>
                      {item.variantName && <div className="text-[11px] text-gray-500">{item.variantName}</div>}
                    </td>
                    <td className="py-2 text-right text-gray-600">{item.quantity}</td>
                    <td className="py-2 text-right text-gray-600">
                      {order.order.paymentMethod === 'points' ? `${item.pointsPrice} pts` : formatMoney(item.unitPrice, item.currency)}
                    </td>
                    <td className="py-2 text-right font-medium text-gray-800">
                      {order.order.paymentMethod === 'points'
                        ? `${item.pointsPrice * item.quantity} pts`
                        : formatMoney(item.totalPrice, item.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {order.order.discountAmount && order.order.discountAmount > 0 ? (
                  <>
                    <tr className="border-t border-gray-200">
                      <td colSpan={3} className="pt-3 text-sm text-gray-500">Subtotal</td>
                      <td className="pt-3 text-right text-gray-500">
                        {order.order.paymentMethod === 'points'
                          ? `${order.order.pointsAmount} pts`
                          : formatMoney(order.order.totalAmount + order.order.discountAmount, items[0]?.currency)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={3} className="py-1 text-sm text-green-600">
                        Voucher discount{order.order.voucherCode ? ` (${order.order.voucherCode})` : ''}
                      </td>
                      <td className="py-1 text-right text-sm text-green-600">− {formatMoney(order.order.discountAmount, items[0]?.currency)}</td>
                    </tr>
                    <tr className="border-t border-gray-200">
                      <td colSpan={3} className="pt-2 text-sm font-semibold text-gray-700">Total</td>
                      <td className="pt-2 text-right font-bold text-gray-900">
                        {order.order.paymentMethod === 'points'
                          ? `${order.order.pointsAmount} pts`
                          : formatMoney(order.order.totalAmount, items[0]?.currency)}
                      </td>
                    </tr>
                  </>
                ) : (
                  <tr className="border-t border-gray-200">
                    <td colSpan={3} className="pt-3 text-sm font-semibold text-gray-700">Total</td>
                    <td className="pt-3 text-right font-bold text-gray-900">
                      {order.order.paymentMethod === 'points'
                        ? `${order.order.pointsAmount} pts`
                        : formatMoney(order.order.totalAmount, items[0]?.currency)}
                    </td>
                  </tr>
                )}
                {order.order.earnPointsAmount > 0 && (
                  <tr>
                    <td colSpan={3} className="pt-1 text-xs text-emerald-600">Points Earned</td>
                    <td className="pt-1 text-right text-xs font-semibold text-emerald-600">+{order.order.earnPointsAmount} pts</td>
                  </tr>
                )}
              </tfoot>
            </table>
          )}

          {order.order.paymentRef && (
            <p className="text-xs text-gray-400">Ref: {order.order.paymentRef}</p>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Close</Button>
          <Button className="flex-1 flex items-center justify-center gap-2" onClick={handlePrint}>
            <Printer size={14} /> Print / Save PDF
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function MerchandisePage() {
  const qc = useQueryClient();
  const { activeProject, activeMemberRole } = useProject();
  const location = useLocation();
  const navigate = useNavigate();

  const canManage =
    activeMemberRole === 'project_admin' ||
    activeMemberRole === 'admin' ||
    activeMemberRole === 'moderator';

  const [tab, setTab] = useState<Tab>('catalog');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartCurrencyError, setCartCurrencyError] = useState('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MerchandiseProduct | undefined>(undefined);
  const [showProductModal, setShowProductModal] = useState(false);
  const [productSaveError, setProductSaveError] = useState('');
  const [shippingTarget, setShippingTarget] = useState<MerchandiseOrderAdminView | null>(null);
  const [shippingForm, setShippingForm] = useState<UpdateShippingPayload>({ shippingStatus: 'new' });
  const [paypalState, setPaypalState] = useState<'idle' | 'capturing' | 'success' | 'error'>('idle');
  const [paypalError, setPaypalError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [pickingSubTab, setPickingSubTab] = useState<'picking' | 'packing'>('packing');
  const [selectedPackingOrderIds, setSelectedPackingOrderIds] = useState<string[]>([]);
  const [productDetailTarget, setProductDetailTarget] = useState<MerchandiseProduct | null>(null);
  const [showReceiptOrder, setShowReceiptOrder] = useState<MerchandiseOrderAdminView | null>(null);

  // PayPal return-from-redirect capture
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    if (sp.get('pp_return') === '1') {
      const ppOrderId = sp.get('token') ?? '';
      const rawItems = sp.get('items') ?? '[]';
      const rawShipping = localStorage.getItem('merch_pp_shipping');
      let shippingAddress: ShippingAddress | undefined;
      if (rawShipping) {
        try {
          shippingAddress = JSON.parse(rawShipping) as ShippingAddress;
        } catch {
          shippingAddress = undefined;
        }
      }
      localStorage.removeItem('merch_pp_shipping');
      const savedVoucher = localStorage.getItem('merch_pp_voucher') || undefined;
      localStorage.removeItem('merch_pp_voucher');
      navigate('/dashboard/merchandise', { replace: true });
      setPaypalState('capturing');
      captureMerchandisePayPalOrder({
        paypalOrderId: ppOrderId,
        items: JSON.parse(decodeURIComponent(rawItems)) as Array<{ variantId: string; quantity: number }>,
        shippingAddress,
        voucherCode: savedVoucher,
      })
        .then(() => {
          setPaypalState('success');
          setCart([]);
          qc.invalidateQueries({ queryKey: ['merch-my-orders'] });
          qc.invalidateQueries({ queryKey: ['merch-products'] });
          setTab('my-orders');
        })
        .catch((e: unknown) => {
          setPaypalState('error');
          setPaypalError(getApiErrorMessage(e, 'Payment capture failed'));
        });
    } else if (sp.get('pp_cancel') === '1') {
      navigate('/dashboard/merchandise', { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cart helpers
  const addToCart = (product: MerchandiseProduct, variant: MerchandiseVariant) => {
    const itemCurrency = product.currency || 'MYR';
    const cartCurrency = cart.length > 0 ? cart[0].currency : null;
    if (cartCurrency && cartCurrency !== itemCurrency) {
      setCartCurrencyError(
        `Your cart contains ${cartCurrency} items. Remove them first to add ${itemCurrency} items.`
      );
      return;
    }
    setCartCurrencyError('');
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variant.id
            ? { ...i, quantity: Math.min(i.quantity + 1, i.maxStock) }
            : i
        );
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productId: product.id,
          productTitle: product.title,
          variantName: variant.name,
          price: variant.price,
          pointsPrice: variant.pointsPrice,
          currency: product.currency || 'MYR',
          imageUrl: variant.imageUrl || product.imageUrl || '',
          quantity: 1,
          maxStock: variant.stockOnHand,
          paymentMethods: parseMethods(product.paymentMethods),
          allowedWalletTypeIds: parseJsonArray(product.allowedWalletTypeIds || '[]'),
          voucherEnabled: product.voucherEnabled ?? true,
        },
      ];
    });
  };

  const updateCartQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: Math.max(0, Math.min(i.quantity + delta, i.maxStock)) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
    setCartCurrencyError('');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const productsQuery = useQuery({
    queryKey: ['merch-products', activeProject?.id],
    queryFn: () => listMerchandiseProducts({ page: 1, size: 100 }),
    enabled: !!activeProject,
  });

  const myOrdersQuery = useQuery({
    queryKey: ['merch-my-orders', activeProject?.id],
    queryFn: () => getMyMerchandiseOrders({ page: 1, size: 100 }),
    enabled: !!activeProject && tab === 'my-orders',
  });

  const adminOrdersQuery = useQuery({
    queryKey: ['merch-admin-orders', activeProject?.id],
    queryFn: () => getAdminMerchandiseOrders({ page: 1, size: 100 }),
    enabled: !!activeProject && canManage && tab === 'fulfillment',
  });

  const pickingQuery = useQuery({
    queryKey: ['merch-picking', activeProject?.id],
    queryFn: () => getMerchandisePickingList(),
    enabled: !!activeProject && canManage && tab === 'picking',
  });

  const packingQuery = useQuery({
    queryKey: ['merch-packing', activeProject?.id],
    queryFn: () => getMerchandisePackingOrders(),
    enabled: !!activeProject && canManage && tab === 'picking',
  });

  const walletTypesQuery = useQuery({
    queryKey: ['wallet-types-merch', activeProject?.id],
    queryFn: async () => {
      const res = await walletApi.listWalletTypes(activeProject!.id);
      return res.data?.data ?? [];
    },
    enabled: !!activeProject,
  });

  const addressBookQuery = useQuery({
    queryKey: ['address-book', activeProject?.id],
    queryFn: () => listAddressBook(),
    enabled: !!activeProject,
  });

  const createProductMut = useMutation({
    mutationFn: createMerchandiseProduct,
  });

  const updateProductMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CreateMerchandiseProductPayload> }) =>
      updateMerchandiseProduct(id, payload),
  });

  const purchaseMut = useMutation({
    mutationFn: purchaseMerchandise,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['merch-my-orders'] });
      qc.invalidateQueries({ queryKey: ['merch-products'] });
      setCart([]);
      setCheckoutError('');
      setShowCheckout(false);
      setTab('my-orders');
    },
    onError: (e: unknown) => setCheckoutError(getApiErrorMessage(e, 'Order failed. Please try again.')),
  });

  const paypalRedirectMut = useMutation({
    mutationFn: createMerchandisePayPalOrder,
    onSuccess: (res) => { window.location.href = res.approveUrl; },
    onError: (e: unknown) => setPaypalError(getApiErrorMessage(e, 'Failed to initiate PayPal payment')),
  });

  const shippingMut = useMutation({
    mutationFn: ({ orderId, payload }: { orderId: string; payload: UpdateShippingPayload }) =>
      updateMerchandiseShipping(orderId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['merch-admin-orders'] });
      qc.invalidateQueries({ queryKey: ['merch-picking'] });
      setShippingTarget(null);
      setShippingForm({ shippingStatus: 'new' });
    },
  });

  const products = productsQuery.data?.data ?? [];
  const myOrders = myOrdersQuery.data?.data ?? [];
  const adminOrders = adminOrdersQuery.data?.data ?? [];
  const pickingItems = useMemo(() => pickingQuery.data ?? [], [pickingQuery.data]);
  const packingOrders = useMemo(() => packingQuery.data ?? [], [packingQuery.data]);

  useEffect(() => {
    setSelectedPackingOrderIds((prev) => {
      if (prev.length === 0) return prev;
      const filtered = prev.filter((id) => packingOrders.some((po: PackingOrder) => po.orderId === id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [packingOrders]);

  const selectedPackingOrders = useMemo(
    () => packingOrders.filter((po: PackingOrder) => selectedPackingOrderIds.includes(po.orderId)),
    [packingOrders, selectedPackingOrderIds]
  );

  const allPackingSelected = packingOrders.length > 0 && selectedPackingOrderIds.length === packingOrders.length;

  const toggleSelectPackingOrder = (orderId: string, checked: boolean) => {
    setSelectedPackingOrderIds((prev) => {
      if (checked) return prev.includes(orderId) ? prev : [...prev, orderId];
      return prev.filter((id) => id !== orderId);
    });
  };

  const toggleSelectAllPackingOrders = (checked: boolean) => {
    setSelectedPackingOrderIds(checked ? packingOrders.map((po: PackingOrder) => po.orderId) : []);
  };

  const productForMembers = useMemo(
    () => products.filter((p) => p.status === 'published' || canManage),
    [products, canManage]
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">

      {/* PayPal capture status banners */}
      {paypalState === 'capturing' && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-700">
          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          Processing your PayPal payment…
        </div>
      )}
      {paypalState === 'success' && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={16} /> Payment successful! Your order has been placed.
        </div>
      )}
      {paypalState === 'error' && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} /> {paypalError || 'Payment capture failed. Please contact support.'}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#eef2ff] flex items-center justify-center">
            <Package size={20} className="text-[#3b5bdb]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Merchandise</h1>
            <p className="text-sm text-gray-500">Curate and manage your community marketplace with ease</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canManage && (
            <Button
              onClick={() => {
                setEditingProduct(undefined);
                setShowProductModal(true);
              }}
            >
              <Plus size={16} /> Add Product
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          { key: 'catalog', label: 'Catalog', icon: Box },
          { key: 'cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
          { key: 'my-orders', label: 'My Orders', icon: ClipboardList },
          { key: 'address-book', label: 'Address Book', icon: BookOpen },
          ...(canManage ? [
            { key: 'manage-products', label: 'Manage Products', icon: Pencil },
            { key: 'fulfillment', label: 'Fulfillment', icon: Truck },
            { key: 'picking', label: 'Picking List', icon: ClipboardList },
          ] : []),
        ] as Array<{ key: Tab; label: string; icon: ComponentType<{ size?: number }>; badge?: number }>).map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3 py-2 rounded-lg text-sm font-medium border flex items-center gap-1.5 relative ${
              tab === key
                ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            <Icon size={14} /> {label}
            {badge != null && badge > 0 && (
              <span className={`ml-1 text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center ${
                tab === key ? 'bg-white text-[#3b5bdb]' : 'bg-[#3b5bdb] text-white'
              }`}>
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ─── Catalog ─────────────────────────────────────────────────────────── */}
      {(tab === 'catalog' || tab === 'manage-products') && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {productForMembers.map((p) => {
            const activeVariants = (p.variants ?? []).filter((v) => v.isActive);
            const minPrice = activeVariants.length > 0 ? Math.min(...activeVariants.map((v) => v.price)) : 0;
            const maxPrice = activeVariants.length > 0 ? Math.max(...activeVariants.map((v) => v.price)) : 0;
            return (
              <div
                key={p.id}
                className="group bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                {/* Product image */}
                <div className="relative aspect-square bg-gray-100">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-200">
                      <Package size={48} />
                    </div>
                  )}
                  {canManage && (
                    <button
                      onClick={() => { setEditingProduct(p); setShowProductModal(true); }}
                      className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/90 shadow flex items-center justify-center text-gray-500 hover:text-[#3b5bdb] transition opacity-0 group-hover:opacity-100"
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                  {p.status !== 'published' && (
                    <span className="absolute top-2 left-2 text-[11px] font-semibold bg-amber-100 text-amber-700 rounded-md px-2 py-0.5 capitalize">
                      {p.status}
                    </span>
                  )}

                </div>

                <div className="p-3 space-y-2">
                  {p.category && (
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-[#3b5bdb] bg-[#eef2ff] rounded-md px-2 py-0.5">
                      {p.category}
                    </span>
                  )}
                  <h3 className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{p.title}</h3>

                  {/* Price range */}
                  <div className="flex items-end gap-1">
                    <span className="text-base font-bold text-[#e03131]">
                      {minPrice === maxPrice ? formatMoney(minPrice, p.currency) : `${formatMoney(minPrice, p.currency)} – ${formatMoney(maxPrice, p.currency)}`}
                    </span>
                  </div>

                  {/* Stock indicator */}
                  <div className="text-[11px] text-gray-400">
                    {activeVariants.reduce((s, v) => s + v.stockOnHand, 0)} in stock
                    {activeVariants.length > 1 && ` · ${activeVariants.length} variants`}
                  </div>

                  {/* Catalog: always open detail modal for both single and multi-variant */}
                  {tab === 'catalog' && p.status === 'published' && activeVariants.length >= 1 && (
                    <button
                      onClick={() => setProductDetailTarget(p)}
                      className="w-full py-2 rounded-xl bg-[#3b5bdb] text-white text-sm font-semibold hover:bg-[#2f4ac4] transition mt-1"
                    >
                      Buy Now
                    </button>
                  )}

                  {/* Admin: variants table (manage-products tab) */}
                  {tab === 'manage-products' && (
                    <div className="rounded-lg border border-gray-100 overflow-hidden mt-1">
                      <div className="grid grid-cols-[1fr_auto_auto_auto] text-[10px] font-semibold text-gray-400 uppercase tracking-wide bg-gray-50 px-2 py-1">
                        <span>Variant</span>
                        <span className="text-right pr-2">Price</span>
                        <span className="text-right pr-2">Pts</span>
                        <span className="text-right">Stk</span>
                      </div>
                      {activeVariants.slice(0, 4).map((v: MerchandiseVariant) => (
                        <div key={v.id} className="grid grid-cols-[1fr_auto_auto_auto] items-center px-2 py-1.5 border-t border-gray-50 gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {v.imageUrl ? (
                              <img src={v.imageUrl} alt={v.name} className="w-6 h-6 rounded object-cover shrink-0 border border-gray-100" />
                            ) : (
                              <div className="w-6 h-6 rounded bg-gray-100 shrink-0" />
                            )}
                            <span className="text-xs text-gray-700 truncate">{v.name}</span>
                          </div>
                          <span className="text-[11px] text-gray-700 text-right pr-2 whitespace-nowrap">{formatMoney(v.price, p.currency)}</span>
                          <span className="text-[11px] text-gray-400 text-right pr-2">{v.pointsPrice || '-'}</span>
                          <span className={`text-[11px] text-right font-medium ${v.stockOnHand === 0 ? 'text-red-400' : 'text-gray-500'}`}>
                            {v.stockOnHand === 0 ? 'Out' : v.stockOnHand}
                          </span>
                        </div>
                      ))}
                      {activeVariants.length > 4 && (
                        <div className="text-center text-[10px] text-gray-400 py-1 border-t border-gray-50">+{activeVariants.length - 4} more</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {!productsQuery.isLoading && productForMembers.length === 0 && (
            <div className="col-span-full text-center py-16 text-gray-400 border-2 border-dashed border-gray-200 rounded-2xl">
              <Package size={36} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No merchandise yet</p>
              {canManage && <p className="text-sm mt-1">Click "Add Product" to get started</p>}
            </div>
          )}
        </div>
      )}

      {/* ─── Cart ────────────────────────────────────────────────────────────── */}
      {tab === 'cart' && (
        <div className="max-w-xl mx-auto space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-16 text-gray-400 border-2 border-dashed border-gray-200 rounded-2xl">
              <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">Your cart is empty</p>
              <p className="text-sm mt-1">Browse the catalog and add items</p>
              <button
                onClick={() => setTab('catalog')}
                className="mt-4 px-4 py-2 rounded-xl bg-[#3b5bdb] text-white text-sm font-medium hover:bg-[#2f4ac4] transition"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.variantId} className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm">
                    {/* Top row: image + info + remove */}
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.productTitle} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-200">
                            <Package size={20} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900 truncate">{item.productTitle}</div>
                        <div className="text-xs text-gray-500">{item.variantName}</div>
                        <div className="text-xs font-medium text-[#3b5bdb] mt-0.5">{formatMoney(item.price, item.currency)} / {item.pointsPrice} pts</div>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.variantId)}
                        className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center text-red-400 hover:bg-red-100 transition shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    {/* Bottom row: qty controls + subtotal */}
                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-50">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => updateCartQty(item.variantId, -1)}
                          className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center hover:bg-gray-200 transition"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-7 text-center text-sm font-bold text-gray-800">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQty(item.variantId, +1)}
                          disabled={item.quantity >= item.maxStock}
                          className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center hover:bg-gray-200 transition disabled:opacity-40"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-gray-900">{formatMoney(item.price * item.quantity, item.currency)}</div>
                        <div className="text-xs text-gray-400">{item.pointsPrice * item.quantity} pts</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-gray-50 rounded-xl px-4 py-3 flex justify-between items-center">
                <span className="font-medium text-gray-700">Total</span>
                <div className="text-right">
                  <div className="text-lg font-bold text-gray-900">
                    {formatMoney(cart.reduce((s, i) => s + i.price * i.quantity, 0), cart[0]?.currency)}
                  </div>
                  <div className="text-xs text-gray-400">
                    {cart.reduce((s, i) => s + i.pointsPrice * i.quantity, 0)} pts
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-3 pt-1">
                <Button variant="outline" onClick={() => setCart([])}>Clear Cart</Button>
                <Button onClick={() => setShowCheckout(true)}>
                  <CreditCard size={15} /> Checkout ({cartCount} items)
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── My Orders ───────────────────────────────────────────────────────── */}
      {tab === 'my-orders' && (
        <div className="space-y-4">
          {myOrdersQuery.isLoading ? (
            <div className="text-sm text-gray-400 py-8 text-center">Loading...</div>
          ) : myOrders.length === 0 ? (
            <div className="text-sm text-gray-400 py-12 text-center border-2 border-dashed border-gray-200 rounded-2xl">
              <ClipboardList size={32} className="mx-auto mb-2 opacity-30" />
              No merchandise orders yet.
            </div>
          ) : (
            myOrders.map((row) => {
              const o = row.order;
              const f = row.fulfillment;
              const shippingStatus = f?.shippingStatus ?? 'new';
              const shippingBadgeColor: Record<string, string> = {
                new: 'bg-gray-100 text-gray-600',
                picking: 'bg-amber-100 text-amber-700',
                packed: 'bg-blue-100 text-blue-700',
                shipped: 'bg-green-100 text-green-700',
                delivered: 'bg-emerald-100 text-emerald-700',
                cancelled: 'bg-red-100 text-red-600',
              };
              let shipAddr: ShippingAddress | null = null;
              try { if (o.shippingAddress) shipAddr = JSON.parse(o.shippingAddress) as ShippingAddress; } catch { /* */ }
              const enrichedItems: MerchandiseOrderItemView[] = row.merchandiseItems ?? [];
              return (
                <div key={o.id} className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                  {/* Invoice header */}
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-gray-400 uppercase tracking-wide">Order</div>
                      <div className="text-sm font-bold text-gray-900 font-mono">#{o.id.slice(0, 8).toUpperCase()}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold capitalize px-2.5 py-1 rounded-full ${
                        o.status === 'paid' ? 'bg-green-100 text-green-700' :
                        o.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>{o.status}</span>
                      <span className={`text-xs font-semibold capitalize px-2.5 py-1 rounded-full flex items-center gap-1 ${shippingBadgeColor[shippingStatus] ?? 'bg-gray-100 text-gray-600'}`}>
                        <Truck size={11} /> {shippingStatus}
                      </span>
                    </div>
                  </div>
                  {/* Order items */}
                  <div className="px-5 py-3 divide-y divide-gray-50">
                    {enrichedItems.length > 0 ? enrichedItems.map((it: MerchandiseOrderItemView) => (
                      <div key={it.id} className="flex items-center justify-between py-2 gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                            {it.imageUrl ? (
                              <img src={it.imageUrl} alt={it.productName} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-300"><Package size={16} /></div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-gray-800 truncate">{it.productName} <span className="text-gray-500">({it.variantName})</span></div>
                            <div className="text-[11px] text-gray-400">× {it.quantity} · {formatMoney(it.unitPrice, it.currency)} each</div>
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-gray-900 shrink-0">{formatMoney(it.totalPrice, it.currency)}</div>
                      </div>
                    )) : (o.items ?? []).map((it) => (
                      <div key={it.id} className="flex items-center justify-between py-2 gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-gray-100 shrink-0 flex items-center justify-center text-gray-300">
                            <Package size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-gray-800 truncate capitalize">{it.itemType.replace('_', ' ')}</div>
                            <div className="text-[11px] text-gray-400">× {it.quantity}</div>
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-gray-900 shrink-0">{formatMoney(it.totalPrice, enrichedItems[0]?.currency)}</div>
                      </div>
                    ))}
                  </div>
                  {/* Footer: payment + total + shipping address */}
                  <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-gray-500 capitalize">{o.paymentMethod === 'points' ? 'Paid with Points' : `Paid via ${o.paymentMethod}`}</span>
                      <span className="text-base font-bold text-gray-900">
                        {o.paymentMethod === 'points' ? `${o.pointsAmount} pts` : formatMoney(o.totalAmount, enrichedItems[0]?.currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      {o.paymentRef && (
                        <span className="text-gray-400">Ref: {o.paymentRef.slice(0, 16)}</span>
                      )}
                    </div>
                    {f?.trackingNumber && (
                      <div className="text-xs text-gray-500">
                        <span className="font-medium">{f.courier || 'Courier'}:</span> {f.trackingNumber}
                      </div>
                    )}
                    {shipAddr && (
                      <div className="text-xs text-gray-500 flex items-start gap-1 pt-1">
                        <MapPin size={11} className="shrink-0 mt-0.5 text-gray-400" />
                        <span>
                          {shipAddr.recipientName} · {shipAddr.phone}<br />
                          {shipAddr.addressLine1}{shipAddr.addressLine2 ? `, ${shipAddr.addressLine2}` : ''}, {shipAddr.city} {shipAddr.postcode}, {shipAddr.state}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-gray-400">{new Date(o.createdAt).toLocaleString()}</div>
                  </div>
                  {/* Receipt button */}
                  <div className="px-5 py-2 bg-white border-t border-gray-100 flex justify-end">
                    <button
                      onClick={() => setShowReceiptOrder(row)}
                      className="flex items-center gap-1.5 text-xs text-[#3b5bdb] hover:text-[#3b5bdb]/80 font-medium"
                    >
                      <Printer size={12} /> Receipt
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ─── Receipt Modal ───────────────────────────────────────────────────── */}
      {showReceiptOrder && (
        <MerchandiseReceiptModal
          order={showReceiptOrder}
          productName={activeProject?.name || ''}
          onClose={() => setShowReceiptOrder(null)}
        />
      )}

      {/* ─── Address Book ────────────────────────────────────────────────────── */}
      {tab === 'address-book' && (
        <AddressBookTab
          addresses={addressBookQuery.data ?? []}
          isLoading={addressBookQuery.isLoading}
          onRefresh={() => qc.invalidateQueries({ queryKey: ['address-book'] })}
        />
      )}

      {/* ─── Fulfillment ─────────────────────────────────────────────────────── */}
      {tab === 'fulfillment' && canManage && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold text-gray-900">Order Fulfillment</h3>
          </CardHeader>
          <CardContent>
            {adminOrdersQuery.isLoading ? (
              <div className="text-sm text-gray-400">Loading...</div>
            ) : adminOrders.length === 0 ? (
              <div className="text-sm text-gray-400 py-6 text-center">No orders found.</div>
            ) : (
              <div className="space-y-3">
                {adminOrders.map((row: MerchandiseOrderAdminView) => {
                  const isPaid = row.order.status === 'paid';
                  let shipAddr: ShippingAddress | null = null;
                  try { if (row.order.shippingAddress) shipAddr = JSON.parse(row.order.shippingAddress) as ShippingAddress; } catch { /* */ }
                  return (
                    <div key={row.order.id} className={`border rounded-xl p-4 ${
                      isPaid ? 'border-gray-100' : 'border-amber-100 bg-amber-50/30'
                    }`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-gray-900 font-mono">#{row.order.id.slice(0, 8).toUpperCase()}</div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            <span className={`capitalize font-medium ${
                              isPaid ? 'text-green-600' : 'text-amber-600'
                            }`}>{row.order.status}</span>
                            {' · '}
                            <span className="capitalize">{row.order.paymentMethod}</span>
                            {' · '}
                            {formatMoney(row.order.totalAmount, row.merchandiseItems?.[0]?.currency)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-gray-400 uppercase tracking-wide">Shipping</div>
                          <span className="text-sm font-semibold capitalize text-gray-800">{row.fulfillment?.shippingStatus || 'new'}</span>
                        </div>
                      </div>
                      {shipAddr && (
                        <div className="mt-2 text-xs text-gray-500 flex items-start gap-1 bg-gray-50 rounded-lg px-3 py-2">
                          <MapPin size={11} className="shrink-0 mt-0.5 text-gray-400" />
                          <span>
                            <span className="font-medium text-gray-700">{shipAddr.recipientName}</span> · {shipAddr.phone}<br />
                            {shipAddr.addressLine1}{shipAddr.addressLine2 ? `, ${shipAddr.addressLine2}` : ''}, {shipAddr.city} {shipAddr.postcode}, {shipAddr.state}
                          </span>
                        </div>
                      )}
                      <div className="mt-2 space-y-1">
                        {(row.merchandiseItems ?? []).map((it) => (
                          <div key={it.id} className="flex items-center gap-2 text-xs text-gray-600">
                            {it.imageUrl && <img src={it.imageUrl} alt={it.variantName} className="w-6 h-6 rounded object-cover shrink-0 border border-gray-100" />}
                            <span className="font-medium text-gray-800">{it.productName}</span>
                            <span className="text-gray-400">({it.variantName})</span>
                            <span>× {it.quantity}</span>
                            <span className="text-gray-400">— {formatMoney(it.totalPrice, it.currency)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        {!isPaid && (
                          <span className="text-xs text-amber-600 font-medium">⚠ Only paid orders can be shipped</span>
                        )}
                        <div className="ml-auto">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!isPaid}
                            onClick={() => {
                              if (!isPaid) return;
                              setShippingTarget(row);
                              setShippingForm({
                                shippingStatus: row.fulfillment?.shippingStatus || 'new',
                                trackingNumber: row.fulfillment?.trackingNumber || '',
                                courier: row.fulfillment?.courier || '',
                                notes: row.fulfillment?.notes || '',
                              });
                            }}
                          >
                            Update Shipping
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ─── Picking / Packing ────────────────────────────────────────────────── */}
      {tab === 'picking' && canManage && (
        <div className="space-y-4">
          {/* Sub-tab toggle */}
          <div className="flex gap-2">
            {(['picking', 'packing'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setPickingSubTab(st)}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
                  pickingSubTab === st
                    ? 'bg-[#3b5bdb] text-white border-[#3b5bdb]'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {st === 'picking' ? '📦 Picking List (Aggregate)' : '🗂 Packing Orders (Per Order)'}
              </button>
            ))}
          </div>

          {pickingSubTab === 'picking' && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-gray-900">Picking List</h3>
                <p className="text-xs text-gray-400 mt-0.5">Total quantities per variant across all outstanding paid orders</p>
              </CardHeader>
              <CardContent>
                {pickingQuery.isLoading ? (
                  <div className="text-sm text-gray-400">Loading...</div>
                ) : pickingQuery.isError ? (
                  <div className="text-sm text-red-500 py-6 text-center">Failed to load picking list.</div>
                ) : pickingItems.length === 0 ? (
                  <div className="text-sm text-gray-400 py-6 text-center">No pending picking items.</div>
                ) : (
                  <div className="space-y-2">
                    {pickingItems.map((item: PickingListItem) => (
                      <div key={item.variantId} className="border border-gray-100 rounded-xl p-3 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{item.productName}</div>
                          <div className="text-xs text-gray-500">{item.variantName} · SKU {item.sku || '-'}</div>
                        </div>
                        <div className="text-xl font-bold text-[#3b5bdb]">{item.totalQty}</div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {pickingSubTab === 'packing' && (
            <div className="space-y-4">
              {packingQuery.isLoading ? (
                <div className="text-sm text-gray-400 py-8 text-center">Loading...</div>
              ) : packingQuery.isError ? (
                <div className="text-sm text-red-500 py-12 text-center border-2 border-dashed border-red-200 rounded-2xl">
                  Failed to load packing orders.
                </div>
              ) : packingOrders.length === 0 ? (
                <div className="text-sm text-gray-400 py-12 text-center border-2 border-dashed border-gray-200 rounded-2xl">
                  <Box size={32} className="mx-auto mb-2 opacity-30" />
                  No packing orders pending.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-100 rounded-xl px-4 py-3">
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allPackingSelected}
                        onChange={(e) => toggleSelectAllPackingOrders(e.target.checked)}
                        className="w-4 h-4 accent-[#3b5bdb]"
                      />
                      Select all orders
                    </label>
                    <button
                      type="button"
                      disabled={selectedPackingOrders.length === 0}
                      onClick={() => printPackingSlips(selectedPackingOrders)}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-[#3b5bdb] text-[#3b5bdb] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#eef2ff] transition"
                    >
                      <Printer size={13} /> Print Selected ({selectedPackingOrders.length})
                    </button>
                  </div>

                  {packingOrders.map((po: PackingOrder) => (
                  <div key={po.orderId} className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                    {/* Order header */}
                    <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={selectedPackingOrderIds.includes(po.orderId)}
                          onChange={(e) => toggleSelectPackingOrder(po.orderId, e.target.checked)}
                          className="w-4 h-4 accent-[#3b5bdb]"
                        />
                        <div>
                          <div className="text-xs text-gray-400 uppercase tracking-wide">Order</div>
                          <div className="font-bold text-gray-900 text-sm font-mono">#{po.orderId.slice(0, 8).toUpperCase()}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs bg-blue-100 text-blue-700 font-semibold px-2.5 py-1 rounded-full capitalize">{po.shippingStatus}</span>
                        {po.memberName && <span className="text-xs text-gray-500">{po.memberName}</span>}
                      </div>
                    </div>
                    {/* Shipping address */}
                    {po.shippingAddress && (
                      <div className="px-5 py-3 border-b border-gray-50 bg-blue-50/30">
                        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                          <MapPin size={11} /> Ship To
                        </div>
                        <div className="text-sm font-semibold text-gray-900">{po.recipientName}</div>
                        <div className="text-xs text-gray-600">{po.phone}</div>
                        <div className="text-xs text-gray-600 mt-0.5">
                          {po.shippingAddress.addressLine1}
                          {po.shippingAddress.addressLine2 ? `, ${po.shippingAddress.addressLine2}` : ''}
                        </div>
                        <div className="text-xs text-gray-600">
                          {po.shippingAddress.city}, {po.shippingAddress.state} {po.shippingAddress.postcode}, {po.shippingAddress.country}
                        </div>
                      </div>
                    )}
                    {/* Items */}
                    <div className="divide-y divide-gray-50">
                      {po.items.map((it, idx) => (
                        <div key={idx} className="flex items-center gap-3 px-5 py-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                            {it.imageUrl ? (
                              <img src={it.imageUrl} alt={it.variantName} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-300"><Package size={16} /></div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-gray-900 truncate">{it.productName}</div>
                            <div className="text-xs text-gray-500">{it.variantName}{it.sku ? ` · SKU: ${it.sku}` : ''}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-bold text-gray-900">× {it.quantity}</div>
                            <div className="text-xs text-gray-400">{formatMoney(it.unitPrice, it.currency)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {/* Fulfillment info + print */}
                    <div className="px-5 py-2.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                      <div className="text-xs text-gray-500">
                        {po.fulfillment?.courier && (
                          <span>{po.fulfillment.courier}{po.fulfillment.trackingNumber ? ` — ${po.fulfillment.trackingNumber}` : ''}</span>
                        )}
                      </div>
                      <button
                        onClick={() => printPackingSlips([po])}
                        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#3b5bdb] transition"
                      >
                        <Printer size={13} /> Print Slip
                      </button>
                    </div>
                  </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── Product Editor Modal ────────────────────────────────────────────── */}
      {showProductModal && (
        <ProductEditorModal
          isOpen={showProductModal}
          onClose={() => { setShowProductModal(false); setEditingProduct(undefined); setProductSaveError(''); }}
          initial={editingProduct}
          isSaving={createProductMut.isPending || updateProductMut.isPending}
          walletTypes={walletTypesQuery.data ?? []}
          saveError={productSaveError}
          onSubmit={async (payload, imageFile, variantImageFiles) => {
            try {
              let product: MerchandiseProduct;
              if (editingProduct) {
                product = await updateProductMut.mutateAsync({ id: editingProduct.id, payload });
              } else {
                product = await createProductMut.mutateAsync(payload);
              }
              if (imageFile) {
                await uploadMerchandiseProductImage(product.id, imageFile);
              }
              // Upload variant images that were selected via file input
              const savedVariants = product.variants ?? [];
              for (let i = 0; i < variantImageFiles.length; i++) {
                const vf = variantImageFiles[i];
                const sv = savedVariants[i];
                if (vf && sv) {
                  await uploadMerchandiseVariantImage(product.id, sv.id, vf);
                }
              }
              qc.invalidateQueries({ queryKey: ['merch-products'] });
              setShowProductModal(false);
              setEditingProduct(undefined);
              setProductSaveError('');
            } catch (e: unknown) {
              const msg = getApiErrorMessage(e, 'Failed to save product.');
              setProductSaveError(msg);
            }
          }}
        />
      )}

      {/* ─── Cart Checkout Modal ─────────────────────────────────────────────── */}
      {showCheckout && cart.length > 0 && (
        <CartCheckoutModal
          cart={cart}
          walletTypes={walletTypesQuery.data ?? []}
          savedAddresses={addressBookQuery.data ?? []}
          defaultCountryCode={activeProject?.defaultCountry}
          isSubmitting={purchaseMut.isPending}
          isPayPalPending={paypalRedirectMut.isPending}
          submitError={checkoutError}
          onClose={() => { setShowCheckout(false); setCheckoutError(''); }}
          onSubmitDirect={(payload) => purchaseMut.mutate(payload)}
          onSaveAddress={(addr) => {
            createAddressBook({
              label: addr.recipientName,
              recipientName: addr.recipientName,
              phone: addr.phone,
              addressLine1: addr.addressLine1,
              addressLine2: addr.addressLine2,
              city: addr.city,
              state: addr.state,
              postcode: addr.postcode,
              country: addr.country,
              isDefault: true,
            }).then(() => qc.invalidateQueries({ queryKey: ['address-book', activeProject?.id] }))
              .catch(() => {});
          }}
          onPayPal={(shippingAddress, voucherCode) => {
            const origin = window.location.origin;
            const itemsParam = encodeURIComponent(
              JSON.stringify(cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })))
            );
            if (shippingAddress) {
              localStorage.setItem('merch_pp_shipping', JSON.stringify(shippingAddress));
            } else {
              localStorage.removeItem('merch_pp_shipping');
            }
            if (voucherCode) {
              localStorage.setItem('merch_pp_voucher', voucherCode);
            } else {
              localStorage.removeItem('merch_pp_voucher');
            }
            paypalRedirectMut.mutate({
              items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
              returnUrl: `${origin}/dashboard/merchandise?pp_return=1&items=${itemsParam}`,
              cancelUrl: `${origin}/dashboard/merchandise?pp_cancel=1`,
              voucherCode,
            });
          }}
        />
      )}

      {/* ─── Product Detail Modal ─────────────────────────────────────────────── */}
      {productDetailTarget && (
        <ProductDetailModal
          product={productDetailTarget}
          cart={cart}
          onAdd={(v) => addToCart(productDetailTarget, v)}
          onUpdateQty={updateCartQty}
          onClose={() => { setProductDetailTarget(null); setCartCurrencyError(''); }}
          onViewCart={() => { setProductDetailTarget(null); setTab('cart'); }}
          currencyError={cartCurrencyError}
        />
      )}

      {/* ─── Shipping Modal ──────────────────────────────────────────────────── */}
      {shippingTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="font-semibold text-lg">Update Shipping</h2>
              <button onClick={() => setShippingTarget(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                shippingMut.mutate({ orderId: shippingTarget.order.id, payload: shippingForm });
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={shippingForm.shippingStatus}
                  onChange={(e) => setShippingForm({ ...shippingForm, shippingStatus: e.target.value as ShippingStatus })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                >
                  {SHIPPING_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Courier</label>
                  <input
                    value={shippingForm.courier || ''}
                    onChange={(e) => setShippingForm({ ...shippingForm, courier: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tracking Number</label>
                  <input
                    value={shippingForm.trackingNumber || ''}
                    onChange={(e) => setShippingForm({ ...shippingForm, trackingNumber: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={shippingForm.notes || ''}
                  onChange={(e) => setShippingForm({ ...shippingForm, notes: e.target.value })}
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setShippingTarget(null)}>Cancel</Button>
                <Button type="submit" disabled={shippingMut.isPending}>{shippingMut.isPending ? 'Saving...' : 'Save'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
