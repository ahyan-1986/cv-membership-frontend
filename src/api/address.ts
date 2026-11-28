import { api } from './client';
import type { AddressBook } from '@/types';

export interface CreateAddressBookPayload {
  label?: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postcode?: string;
  country?: string;
  isDefault?: boolean;
}

export const listAddressBook = async (): Promise<AddressBook[]> => {
  const res = await api.get<{ data: AddressBook[] }>('/api/member/address-book');
  return res.data.data;
};

export const createAddressBook = async (
  payload: CreateAddressBookPayload
): Promise<AddressBook> => {
  const res = await api.post<{ data: AddressBook }>('/api/member/address-book', payload);
  return res.data.data;
};

export const updateAddressBook = async (
  id: string,
  payload: Partial<CreateAddressBookPayload>
): Promise<AddressBook> => {
  const res = await api.put<{ data: AddressBook }>(`/api/member/address-book/${id}`, payload);
  return res.data.data;
};

export const deleteAddressBook = async (id: string): Promise<void> => {
  await api.delete(`/api/member/address-book/${id}`);
};

export const setDefaultAddress = async (id: string): Promise<AddressBook> => {
  const res = await api.patch<{ data: AddressBook }>(`/api/member/address-book/${id}/default`, {});
  return res.data.data;
};
