import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAiProvider } from '@/server/ai';
import { createMockProvider } from '@/server/ai/mock';
import { createOllamaProvider } from '@/server/ai/ollama';
import { buildPrompt } from '@/server/ai/prompts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const baseInput = {
  action: 'IMPROVE' as const,
  articleType: 'EXPANDED' as const,
  model: 'qwen3.5:4b',
  sectionContent: 'Texto original com fatos.',
};

describe('prompts de IA', () => {
  it('inclui delimitadores, ação e instrução de não inventar fatos', () => {
    const built = buildPrompt(baseInput);

    expect(built.prompt).toContain('Não invente fatos');
    expect(built.prompt).toContain('AÇÃO: IMPROVE');
    expect(built.prompt).toContain('<<<INICIO_TEXTO_USUARIO>>>');
    expect(built.prompt).toContain('<<<FIM_TEXTO_USUARIO>>>');
    expect(built.prompt).toContain('Texto original com fatos.');
  });

  it('monta o payload Ollama exato com hash determinístico', () => {
    const built = buildPrompt(baseInput);
    const payload = JSON.parse(built.payload) as {
      model: string;
      prompt: string;
      stream: boolean;
      think: boolean;
      options: { temperature: number; top_p: number; num_predict: number };
    };

    expect(payload.model).toBe('qwen3.5:4b');
    expect(payload.stream).toBe(false);
    expect(payload.think).toBe(false);
    expect(payload.prompt).toBe(built.prompt);
    expect(payload.options).toEqual({ temperature: 0.3, top_p: 0.9, num_predict: 1200 });
    expect(built.payloadHash).toBe(createHash('sha256').update(built.payload).digest('hex'));
    expect(buildPrompt(baseInput).payloadHash).toBe(built.payloadHash);
  });

  it('trunca a entrada de GENERATE_ABSTRACT de forma determinística', () => {
    const built = buildPrompt({
      action: 'GENERATE_ABSTRACT',
      articleType: 'COMPLETE',
      model: 'qwen3.5:4b',
      abstractInputs: {
        introduction: 'a'.repeat(7_000),
        methodology: 'm',
        results: 'r',
        conclusion: 'c',
      },
    });

    expect(built.truncated).toBe(true);
    expect(built.prompt).toContain('conteúdo truncado');
    expect(built.prompt).toContain('a'.repeat(6_000));
    expect(built.prompt).not.toContain('a'.repeat(6_001));
    expect(built.prompt).toContain('150 a 250 palavras');
  });

  it('usa a faixa do resumo conforme o tipo', () => {
    const expanded = buildPrompt({
      action: 'GENERATE_ABSTRACT',
      articleType: 'EXPANDED',
      model: 'qwen3.5:4b',
    });

    expect(expanded.prompt).toContain('100 a 150 palavras');
    expect(expanded.truncated).toBe(false);
  });
});

describe('mock provider', () => {
  it('não faz rede e é determinístico por ação', async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('rede não deveria ser chamada');
    });
    vi.stubGlobal('fetch', fetchSpy);

    const payload = buildPrompt(baseInput).payload;
    const provider = createAiProvider({ AI_MOCK: 'true' });
    const first = await provider.generate(payload);
    const second = await provider.generate(payload);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(first).toBe(second);
    expect(first).toContain('mock');
  });

  it('retorna saídas distintas para STRUCTURE e GENERATE_ABSTRACT', async () => {
    const structure = createMockProvider();
    const abstract = createMockProvider();

    const structureText = await structure.generate(
      buildPrompt({ ...baseInput, action: 'STRUCTURE' }).payload,
    );
    const abstractText = await abstract.generate(
      buildPrompt({
        action: 'GENERATE_ABSTRACT',
        articleType: 'COMPLETE',
        model: 'qwen3.5:4b',
      }).payload,
    );

    expect(structureText).not.toBe(abstractText);
  });
});

describe('provider Ollama', () => {
  it('envia exatamente o payload persistido', async () => {
    const fetchSpy = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toContain('/api/generate');
      expect(init.method).toBe('POST');
      return {
        ok: true,
        json: async () => ({ response: 'saída do modelo' }),
      };
    });
    vi.stubGlobal('fetch', fetchSpy);

    const built = buildPrompt(baseInput);
    const provider = createOllamaProvider({
      OLLAMA_BASE_URL: 'http://ollama.local/',
      OLLAMA_MODEL: 'qwen3.5:4b',
      OLLAMA_TIMEOUT_MS: '5000',
    });

    await expect(provider.generate(built.payload)).resolves.toBe('saída do modelo');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://ollama.local/api/generate',
      expect.objectContaining({ body: built.payload }),
    );
  });

  it('mapeia timeout para AI_TIMEOUT', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => {
              const error = new Error('aborted');
              error.name = 'AbortError';
              reject(error);
            });
          }),
      ),
    );

    const provider = createOllamaProvider({ OLLAMA_TIMEOUT_MS: '5' });
    await expect(provider.generate('{}')).rejects.toMatchObject({
      code: 'AI_TIMEOUT',
      status: 504,
    });
  });

  it('mapeia conexão recusada para AI_UNAVAILABLE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );

    const provider = createOllamaProvider({ OLLAMA_TIMEOUT_MS: '100' });
    await expect(provider.generate('{}')).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
      status: 502,
    });
  });
});

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

describe('transparência da IA', () => {
  it('nenhum arquivo cliente referencia OLLAMA_BASE_URL', () => {
    const files = [...listFiles('src/components'), ...listFiles('src/app')].filter((file) =>
      /\.(ts|tsx)$/.test(file),
    );

    for (const file of files) {
      expect(readFileSync(file, 'utf8'), file).not.toContain('OLLAMA_BASE_URL');
    }
  });
});