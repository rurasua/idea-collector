// Componente que detecta URLs en un texto y las hace tappables.
// Renderiza el texto con las URLs subrayadas + color azul, y al tocarlas
// las abre en el navegador del celular.
//
// Soporta http://, https://, y dominios comunes (www.youtube.com, youtu.be).
// Si un texto NO tiene URLs, se renderiza como texto normal sin cambios.

import { Text, Linking, StyleSheet, type TextStyle } from 'react-native';

const URL_REGEX = /(https?:\/\/[^\s<>"']+|www\.[a-z0-9-]+\.[a-z]{2,}[^\s<>"']*|youtu\.be\/[a-zA-Z0-9_-]+)/gi;

interface LinkifyProps {
  text: string;
  style?: TextStyle;
  numberOfLines?: number;
}

export function Linkify({ text, style, numberOfLines }: LinkifyProps) {
  if (!text) return null;
  const parts: Array<{ text: string; url: string | null }> = [];
  let lastIndex = 0;
  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      parts.push({ text: text.slice(lastIndex, start), url: null });
    }
    const raw = match[0];
    const url = raw.startsWith('http') ? raw : `https://${raw}`;
    parts.push({ text: raw, url });
    lastIndex = start + raw.length;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), url: null });
  }
  // Si no hubo matches, devolvemos un Text plano (sin links).
  if (parts.length === 0) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((p, i) =>
        p.url ? (
          <Text
            key={i}
            style={styles.link}
            onPress={() => Linking.openURL(p.url!)}
          >
            {p.text}
          </Text>
        ) : (
          <Text key={i}>{p.text}</Text>
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: {
    color: '#0A84FF',
    textDecorationLine: 'underline',
  },
});