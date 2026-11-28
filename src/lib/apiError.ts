import axios from 'axios';

export function getApiErrorMessage(error: unknown, fallback = 'Request failed.') {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as any;
    return (
      data?.error ||
      data?.message ||
      data?.data?.error ||
      data?.data?.message ||
      error.message ||
      fallback
    );
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}