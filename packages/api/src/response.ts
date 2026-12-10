export type ApiSuccess<T> = {
  message: string;
  data: T;
  success: true;
  meta?: Record<string, unknown>;
};

export type ApiError = {
  message: string;
  success: false;
  data: null;
  meta: null;
  error: {
    code: string;
    details?: unknown;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
