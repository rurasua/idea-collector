// SPEC-011 - Update checker.
// Consulta el ultimo release de GitHub y compara con la version actual de la app.
// Si hay version nueva, devuelve UpdateInfo para mostrar el banner.

import * as SecureStore from 'expo-secure-store';

const GITHUB_API = 'https://api.github.com/repos/rurasua/idea-collector/releases/latest';
const DISMISS_KEY = 'update_dismissed_at';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export interface UpdateInfo {
  available: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  releaseNotes?: string;
  publishedAt: string;
}

interface GitHubReleaseResponse {
  tag_name: string;
  html_url: string;
  body?: string;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
}

// Parsea "v1.2.3" o "1.2.3" a tupla [1, 2, 3]. Devuelve null si no es valido.
function parseVersion(s: string): [number, number, number] | null {
  if (!s) return null;
  const m = s.replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

// Compara versiones: 1 si a>b, -1 si a<b, 0 si iguales.
function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(GITHUB_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data: GitHubReleaseResponse = await res.json();
    if (data.draft || data.prerelease) return null;

    const current = parseVersion(currentVersion);
    const latest = parseVersion(data.tag_name);
    if (!current || !latest) return null;

    if (compareVersions(latest, current) <= 0) return null; // no hay update

    // Hay update. Chequear si el usuario lo descarto hace menos de 24h.
    const dismissedAtStr = await SecureStore.getItemAsync(DISMISS_KEY);
    if (dismissedAtStr) {
      const dismissedAt = Number(dismissedAtStr);
      if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        return null; // todavia dentro del TTL de "Mas tarde"
      }
    }

    return {
      available: true,
      currentVersion: current.join('.'),
      latestVersion: latest.join('.'),
      releaseUrl: data.html_url,
      releaseNotes: data.body?.slice(0, 500),
      publishedAt: data.published_at,
    };
  } catch (err) {
    // Silent fail: sin red, no se rompe la app.
    return null;
  }
}

export async function dismissUpdate(): Promise<void> {
  await SecureStore.setItemAsync(DISMISS_KEY, String(Date.now()));
}