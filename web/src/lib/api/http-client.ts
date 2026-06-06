import { z } from "zod";
import { parseApiResponse } from "@/lib/api-parse";

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getJson<S extends z.ZodTypeAny>(
  url: string,
  schema: S,
  init?: Omit<RequestInit, "method">
): Promise<z.output<S>> {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5016";
  const absoluteUrl = url.startsWith("http://") || url.startsWith("https://") ? url : `${base}${url}`;
  const response = await fetch(absoluteUrl, { ...init, method: "GET", cache: "no-store" });
  if (!response.ok) {
    throw new HttpError(response.status, `API request failed: ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  return parseApiResponse(schema, payload);
}
