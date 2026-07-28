// SPEC-012 - Image OCR + capture.
// Combina expo-image-picker (galeria) + ML Kit OCR.

import * as ImagePicker from 'expo-image-picker';
import MLKit, { type MlkitOcrResult, type MKLBlock } from 'react-native-mlkit-ocr';
import { rememberImagePath } from './image-storage';

export interface CaptureResult {
  imagePath: string;  // URI local (cache o picker, ver image-storage.ts)
  ocrTexto: string;   // texto extraido (puede ser vacio)
}

export async function pickFromGallery(): Promise<CaptureResult | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Permiso de galeria denegado');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    quality: 0.8,
    allowsEditing: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return processImage(result.assets[0].uri);
}

/**
 * Helper publico: corre OCR sobre un URI ya seleccionado y guarda el path.
 */
export async function processImage(uri: string): Promise<CaptureResult> {
  let ocrTexto = '';
  try {
    const blocks: MlkitOcrResult = await MLKit.detectFromUri(uri);
    ocrTexto = blocks.map((b: MKLBlock) => b.text).filter(Boolean).join('\n').trim();
  } catch (err) {
    console.warn('OCR fallo:', String(err));
  }
  const imagePath = rememberImagePath(uri);
  return { imagePath, ocrTexto };
}