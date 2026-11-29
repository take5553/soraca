import { DetailedError, hc, parseResponse } from "hono/client";
import type { Api } from "../server/app";

export const client = hc<Api>("/").api;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

// 失敗したら API が返す { error } の文言と状態コードで投げる
export const call: typeof parseResponse = async (res) => {
  try {
    return await parseResponse(res);
  } catch (e) {
    if (!(e instanceof DetailedError)) throw e;
    const data = e.detail?.data as { error?: string } | undefined;
    throw new ApiError(data?.error ?? e.message, e.statusCode);
  }
};

export const isNotFound = (e: unknown) =>
  e instanceof ApiError && e.status === 404;
