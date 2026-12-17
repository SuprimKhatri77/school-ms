/** A request from a server component that didn't return data. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number | undefined,
    readonly code: string | undefined,
  ) {
    super(
      `API request failed (${status ?? "no response"}${code ? `, ${code}` : ""})`,
    );
    this.name = "ApiRequestError";
  }
}

type ApiResult<T> = {
  data?: { data?: T; code?: string } | undefined;
  error?: { code?: string } | unknown;
  response?: Response;
};

/**
 * The data from a generated server-client call, or an ApiRequestError. Use in
 * server components under a SectionBoundary, which shows the error with a
 * retry.
 */
export async function apiData<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (error || data?.data === undefined) {
    const code = (error as { code?: string } | undefined)?.code;
    throw new ApiRequestError(response?.status, code);
  }
  return data.data;
}

/** Like apiData, but a 404 gives null: for things that may not exist yet. */
export async function apiDataOrNull<T>(
  request: Promise<ApiResult<T>>,
): Promise<T | null> {
  const result = await request;
  if (result.response?.status === 404) return null;
  return apiData(Promise.resolve(result));
}

/** The total from a paged list, asked for with limit=1. */
export async function apiTotal(
  request: Promise<{
    data?: { meta?: { total: number } } | undefined;
    error?: unknown;
    response?: Response;
  }>,
): Promise<number> {
  const { data, error, response } = await request;
  if (error || data?.meta === undefined) {
    const code = (error as { code?: string } | undefined)?.code;
    throw new ApiRequestError(response?.status, code);
  }
  return data.meta.total;
}
