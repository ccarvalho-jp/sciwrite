import type { AiProvider } from './provider';

const ACTION_PATTERN = /AÇÃO:\s*(STRUCTURE|IMPROVE|GENERATE_ABSTRACT)/;

const FALLBACK =
  'Texto revisado pelo mock: a clareza e a coesão foram melhoradas sem acrescentar informações novas.';

const OUTPUTS: Record<string, string> = {
  STRUCTURE:
    'Texto reorganizado pelo mock: o conteúdo foi separado em parágrafos claros, mantendo os fatos originais.',
  IMPROVE: FALLBACK,
  GENERATE_ABSTRACT:
    'Resumo gerado pelo mock: este texto sintetiza a introdução, os métodos, os resultados e a conclusão apresentados.',
};

export function createMockProvider(model = 'mock-deterministico'): AiProvider {
  return {
    model,
    async generate(payload: string): Promise<string> {
      const action = ACTION_PATTERN.exec(payload)?.[1] ?? 'IMPROVE';
      return OUTPUTS[action] ?? FALLBACK;
    },
  };
}