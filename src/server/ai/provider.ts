import { AppError } from '@/server/errors';

export type AiAction = 'STRUCTURE' | 'IMPROVE' | 'GENERATE_ABSTRACT';

export type AiProvider = {
  model: string;
  generate(payload: string): Promise<string>;
};

export function aiUnavailable(): AppError {
  return new AppError(
    'AI_UNAVAILABLE',
    'O serviço de IA está indisponível. Tente novamente.',
    502,
  );
}

export function aiTimeout(): AppError {
  return new AppError('AI_TIMEOUT', 'A IA demorou demais para responder.', 504);
}