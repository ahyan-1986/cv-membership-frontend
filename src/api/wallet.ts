import { api } from './client';
import type { PageableRequest } from '@/types';

export const walletApi = {
  listWalletTypes: (appProjectId: string) =>
    api.get(`/api/payment/wallet-type/list`, { params: { appProjectId } }),

  addWalletType: (body: { code: string; name: string; description: string; currency: string }) =>
    api.post('/api/payment/wallet-type/new-type', body),

  findWalletById: (id: string) =>
    api.get(`/api/payment/wallet/find-wallet-by-id/${id}`),

  listWallets: (body: { projectMemberId: string; dynamicWalletTypeId?: string; isEnabled?: 'Y' | 'N' }) =>
    api.post('/api/payment/wallet/find-wallet-list-by-property', body),

  createTransaction: (body: {
    projectMemberId: string;
    dynamicWalletTypeId: string;
    amountIn: number;
    amountOut: number;
    refNo: string;
    description: string;
    remarks: string;
  }) => api.post('/api/payment/wallet/create-transaction', body),

  findTransactionById: (id: string) =>
    api.get(`/api/payment/wallet/find-transaction-by-id/${id}`),

  listTransactions: (body: PageableRequest) =>
    api.post('/api/payment/transaction/find-transaction-by-property-and-pageable', body),
};
