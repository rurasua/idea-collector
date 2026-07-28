// SPEC-008 + SPEC-012 - Share Sheet handler.
// Parsea el contenido compartido: imagen, URL, o texto.

export interface SharedContent {
  type: 'image' | 'url' | 'text';
  url?: string;       // si type=url
  text?: string;      // si type=text o contexto
  domain?: string;    // si type=url
  imagePath?: string; // si type=image (uri local del plugin)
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

/**
 * Parsea el intent de Share Sheet.
 *
 * El plugin `react-native-receive-sharing-intent` manda `files: [{ uri, mimeType }]`
 * para imagenes, o `url/text/message` para URL/texto segun la app origen.
 */
export function parseSharedIntent(input: {
  url?: string;
  text?: string;
  message?: string;
  files?: Array<{ uri?: string; mimeType?: string; filePath?: string }>;
}): SharedContent | null {
  // Caso imagen: el plugin devuelve files[].uri (content:// o file://).
  if (input.files && input.files.length > 0) {
    const f = input.files[0];
    // Algunos plugins devuelven filePath en vez de uri.
    const imagePath = f.uri ?? f.filePath;
    if (imagePath) {
      return { type: 'image', imagePath };
    }
  }
  // Caso URL.
  if (input.url) {
    const domain = extractDomain(input.url) ?? undefined;
    return { type: 'url', url: input.url, domain };
  }
  // Caso texto (puede contener URL adentro).
  const text = input.text ?? input.message;
  if (!text) return null;
  const url = extractUrlFromText(text);
  if (url) {
    const domain = extractDomain(url) ?? undefined;
    return { type: 'url', url, text, domain };
  }
  return { type: 'text', text };
}