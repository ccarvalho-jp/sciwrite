import { createMockProvider } from './mock';
import { createOllamaProvider } from './ollama';
import type { AiProvider } from './provider';

export function createAiProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  if (env.AI_MOCK === 'true') {
    return createMockProvider('mock-deterministico');
  }

  return createOllamaProvider(env);
}

export type { AiAction, AiProvider } from './provider';