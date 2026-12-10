import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

interface ApiFieldError {
  field?: string;
  message?: string;
}

interface ApiErrorData {
  message?: string;
  code?: string;
  errors?: ApiFieldError[];
}

const formatFieldErrors = (errors: ApiFieldError[]): string =>
  errors
    .map((item) => {
      const field = item.field?.replace(/^body\./, '') ?? '';
      if (field && item.message) return `${field}: ${item.message}`;
      return item.message ?? '';
    })
    .filter(Boolean)
    .join('; ');

export const getErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'data' in error
  ) {
    const fetchError = error as FetchBaseQueryError;
    if (typeof fetchError.data === 'object' && fetchError.data !== null && 'message' in fetchError.data) {
      const data = fetchError.data as ApiErrorData;
      const details = Array.isArray(data.errors) ? formatFieldErrors(data.errors) : '';
      if (details && data.message && data.message.toLowerCase() === 'validation error') {
        return details;
      }
      if (details) return `${data.message ?? fallback}: ${details}`;
      return data.message ?? fallback;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
};
