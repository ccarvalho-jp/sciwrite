import { AppError } from '@/server/errors';

import { aiTimeout, aiUnavailable, type AiProvider } from './provider';

const DEFAULT_BASE_URL = 'http://localhost:11434';
const DEFAULT_MODEL = 'qwen3.5:4b';
const DEFAULT_TIMEOUT_MS = 60_000;

export function createOllamaProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  const baseUrl = (env.OLLAMA_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = env.OLLAMA_MODEL || DEFAULT_MODEL;
  const parsedTimeout = Number.parseInt(env.OLLAMA_TIMEOUT_MS ?? '', 10);
  const timeoutMs =
    Number.isInteger(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : DEFAULT_TIMEOUT_MS;

  return {
    model,
    async generate(payload: string): Promise<string> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(`${baseUrl}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          signal: controller.signal,
        });

        if (!response.ok) {
          throw aiUnavailable();
        }

        const body: unknown = await response.json();
        const text =
          typeof body === 'object' && body !== null && 'response' in body
            ? (body as { response?: unknown }).response
            : undefined;

        if (typeof text !== 'string' || text.trim() === '') {
          throw aiUnavailable();
        }

        return text.trim();
      } catch (error) {
        if (error instanceof AppError) throw error;
        if (error instanceof Error && error.name === 'AbortError') {
          throw aiTimeout();
        }
        throw aiUnavailable();
      } finally {
        clearTimeout(timer);
      }
    },
  };
}