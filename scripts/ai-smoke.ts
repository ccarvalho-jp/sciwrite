import 'dotenv/config';

import { createAiProvider } from '../src/server/ai';
import { buildPrompt } from '../src/server/ai/prompts';

async function main(): Promise<void> {
  const provider = createAiProvider({ ...process.env, AI_MOCK: 'false' });
  const built = buildPrompt({
    action: 'IMPROVE',
    articleType: 'EXPANDED',
    model: provider.model,
    sectionContent:
      'A pesquisa analisou o uso de ferramentas digitais por estudantes. Os resultados mostram melhora na organização.',
  });

  console.log(`Modelo: ${provider.model}`);
  const started = Date.now();
  const output = await provider.generate(built.payload);
  console.log(`Latência: ${Date.now() - started}ms`);
  console.log(output.slice(0, 600));
}

main().catch((error: unknown) => {
  console.error('Smoke de IA falhou:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});