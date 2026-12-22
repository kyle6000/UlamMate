import { Alert, Linking } from 'react-native';
import Constants from 'expo-constants';

const RELEASES_URL =
  'https://api.github.com/repos/kyle6000/UlamMate-app/releases/latest';
const WEBSITE_URL = 'https://ulammate.app';
const REQUEST_TIMEOUT_MS = 5000;
const MAX_BODY_PREVIEW_LENGTH = 180;

interface GitHubRelease {
  tag_name?: string;
  body?: string | null;
  draft?: boolean;
  prerelease?: boolean;
}

let hasCheckedThisSession = false;

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

function parseSemver(version: string): [number, number, number] {
  const parts = normalizeVersion(version).split('-')[0].split('.');
  return [
    Number.parseInt(parts[0] ?? '0', 10) || 0,
    Number.parseInt(parts[1] ?? '0', 10) || 0,
    Number.parseInt(parts[2] ?? '0', 10) || 0,
  ];
}

function isNewerVersion(candidate: string, current: string): boolean {
  const [cMaj, cMin, cPatch] = parseSemver(candidate);
  const [curMaj, curMin, curPatch] = parseSemver(current);

  if (cMaj !== curMaj) return cMaj > curMaj;
  if (cMin !== curMin) return cMin > curMin;
  return cPatch > curPatch;
}

function formatReleaseBody(body: string | null | undefined): string {
  if (!body) return '';
  const trimmed = body.trim();
  if (!trimmed) return '';
  if (trimmed.length <= MAX_BODY_PREVIEW_LENGTH) return trimmed;
  return `${trimmed.slice(0, MAX_BODY_PREVIEW_LENGTH).trimEnd()}...`;
}

export async function checkAppUpdate(): Promise<void> {
  if (hasCheckedThisSession) return;
  hasCheckedThisSession = true;

  const currentVersion = Constants.expoConfig?.version;
  if (!currentVersion) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(RELEASES_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller.signal,
    });

    if (!response.ok) return;

    const release = (await response.json()) as GitHubRelease;
    if (release.draft || release.prerelease || !release.tag_name) return;

    const latestVersion = normalizeVersion(release.tag_name);
    if (!latestVersion || !isNewerVersion(latestVersion, currentVersion)) {
      return;
    }

    const preview = formatReleaseBody(release.body);
    const message = preview
      ? `A newer version of UlamMate is ready on our website.\n\n${preview}`
      : 'A newer version of UlamMate is ready on our website.';

    Alert.alert(`Update Available (v${latestVersion})`, message, [
      { text: 'Later', style: 'cancel' },
      {
        text: 'Update Now',
        onPress: () => {
          Linking.openURL(WEBSITE_URL).catch(() => {});
        },
      },
    ]);
  } catch {
    // Offline-first: silently ignore network errors, timeouts, or parse failures
  } finally {
    clearTimeout(timeoutId);
  }
}
