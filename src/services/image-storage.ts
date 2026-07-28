// SPEC-012 - Image storage (minimal para v0.4).
// En esta primera version NO copiamos la imagen a un cache local:
// el URI que devuelve expo-image-picker ya es valido para el plugin de OCR.
// Cuando agreguemos export/import (SPEC-020), ahi si copiaremos a cacheDirectory
// para que la imagen sobreviva a reinicios de la app.
//
// Esta funcion existe como placeholder para que el contrato no cambie
// cuando se implemente la persistencia real.

export function rememberImagePath(uri: string): string {
  // Por ahora, devolvemos el URI tal cual. Cuando se implemente cache,
  // ahi se copia a FileSystem.cacheDirectory.
  return uri;
}