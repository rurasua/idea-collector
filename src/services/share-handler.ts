// SPEC-008 - Share Sheet handler.
// Parsea el contenido compartido (URL o texto) y extrae metadata basica.

export interface SharedContent {
  type: 'url' | 'text';
  url?: string;
  text?: string;
  domain?: string;
}

const URL_REGEX = /(https?:\/\/[^\s]+)/i;

export function extractUrlFromText(text: string): string | null {
  if (!text) return null;
  const m = text.match(URL_REGEX);
  return m ? m[1] : null;
}

// Extrae el dominio de una URL, sin subdominio "www.".
// "https://www.youtube.com/watch?v=abc" -> "youtube.com"
// "https://youtu.be/abc" -> "youtu.be"
export function extractDomain(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function parseSharedIntent(input: { url?: string; text?: string; message?: string }): SharedContent | null {
  // El plugin puede mandar url, text, o message segun la app origen.
  if (input.url) {
    const domain = extractDomain(input.url) ?? undefined;
    return { type: 'url', url: input.url, domain };
  }
  const text = input.text ?? input.message;
  if (!text) return null;
  const url = extractUrlFromText(text);
  if (url) {
    const domain = extractDomain(url) ?? undefined;
    return { type: 'url', url, text, domain };
  }
  return { type: 'text', text };
}