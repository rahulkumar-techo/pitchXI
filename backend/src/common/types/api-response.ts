import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(res: Response, data: T, meta: PaginationMeta | null = null, statusCode = 200): Response {
  return res.status(statusCode).json({
    success: true,
    data,
    meta,
  });
}
