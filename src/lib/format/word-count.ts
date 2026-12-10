const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/**
 * Definição única de contagem de palavras do produto.
 * Normaliza NFC, conta tokens com letra ou número e mantém hífen/apóstrofo internos.
 */
export function countWords(text: string): number {
  return text.normalize('NFC').match(TOKEN)?.length ?? 0;
}

export function countSectionWords(sections: Iterable<{ content: string }>): number {
  let total = 0;
  for (const section of sections) {
    total += countWords(section.content);
  }
  return total;
}