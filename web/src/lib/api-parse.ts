import { z } from "zod";

export function parseApiResponse<S extends z.ZodTypeAny>(schema: S, payload: unknown): z.output<S> {
  return schema.parse(payload);
}