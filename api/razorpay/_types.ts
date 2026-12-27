export interface VercelRequest {
  method?: string;
  headers: Record<string, string | undefined>;
  body?: Record<string, unknown>;
}

export interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => VercelResponse;
}
