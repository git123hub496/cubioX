import { useEffect, useState } from 'react';
import { AvatarConfig } from '../types';
import { StoredAuthSession, getStoredAuthSession } from './authService';
import { getMyProfile } from './profileService';
import { sounds } from './sound';

export type CubioXThemeMode = 'dark' | 'light';

export interface CubioXCustomApp {
  id: string;
  title: string;
  targetType: 'url' | 'app';
  target: string; // URL for 'url', or built-in shortcut key for 'app'
  color: string;
  iconKey:
    | 'globe'
    | 'gamepad'
    | 'code'
    | 'music'
    | 'video'
    | 'book'
    | 'compass'
    | 'star'
    | 'terminal'
    | 'layers';
  createdAt: string;
}

export interface CubioXConsoleProfile {
  profileId: string;
  username: string;
  avatar: AvatarConfig;
  isLocal: boolean;
  lastActiveAt: string;
  // Saved snapshots so switching users never wipes Firebase/local sessions
  authSession: StoredAuthSession | null;
  profileJson: string | null;
  avatarJson: string | null;
  partyPlayerId: string | null;
  creatorId: string | null;
}

export type CubioXAccentMode = 'avatar' | 'custom';

export interface CubioXOSSettings {
  theme: CubioXThemeMode;
  brightness: number; // 20..100
  volume: number; // 0..100
  wifiEnabled: boolean;
  bluetoothEnabled: boolean;
  accentMode: CubioXAccentMode;
  accentColor: string;
}

export const CUBIOX_ACCENT_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Orange', hex: '#FF6B00' },
  { label: 'Green', hex: '#10B981' },
  { label: 'Sky', hex: '#0EA5E9' },
  { label: 'Purple', hex: '#8B5CF6' },
  { label: 'Rose', hex: '#F43F5E' },
  { label: 'Amber', hex: '#F59E0B' },
  { label: 'Teal', hex: '#14B8A6' },
  { label: 'Slate', hex: '#64748B' },
];

interface ElectronCubioXBridge {
  isElectron?: boolean;
  setVolume?: (percent: number) => Promise<boolean> | void;
  setBrightness?: (percent: number) => Promise<boolean> | void;
  setWifi?: (enabled: boolean) => Promise<boolean> | void;
  setBluetooth?: (enabled: boolean) => Promise<boolean> | void;
  power?: (action: 'shutdown' | 'reboot' | 'sleep' | 'quit') => Promise<boolean> | void;
  getSystemInfo?: () => Promise<{ platform?: string; arch?: string }>;
}

declare global {
  interface Window {
    cubioxOS?: ElectronCubioXBridge;
  }
}

const SETTINGS_KEY = 'cubiox_os_settings_v1';
const PROFILES_KEY = 'cubiox_console_profiles_v1';
const CUSTOM_APPS_PREFIX = 'cubiox_custom_apps_v1_';
const SETTINGS_EVENT = 'cubiox_os_settings_changed';
const PROFILES_EVENT = 'cubiox_console_profiles_changed';
const CUSTOM_APPS_EVENT = 'cubiox_custom_apps_changed';

const DEFAULT_SETTINGS: CubioXOSSettings = {
  theme: 'dark',
  brightness: 100,
  volume: 80,
  wifiEnabled: true,
  bluetoothEnabled: true,
  accentMode: 'avatar',
  accentColor: '#FF6B00',
};

export function normalizeHexColor(input: string | undefined | null, fallback = '#FF6B00'): string {
  if (!input) return fallback;
  const raw = input.trim();
  const m3 = raw.match(/^#?([0-9a-fA-F]{3})$/);
  if (m3) {
    const [r, g, b] = m3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const m6 = raw.match(/^#?([0-9a-fA-F]{6})$/);
  if (m6) {
    return `#${m6[1]}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(r1 * w + r2 * (1 - w), g1 * w + g2 * (1 - w), b1 * w + b2 * (1 - w));
}

function getContrastText(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? '#111113' : '#FFFFFF';
}

export function resolveCubioXAccent(
  settings: Pick<CubioXOSSettings, 'accentMode' | 'accentColor'>,
  avatarColor?: string | null
): string {
  if (settings.accentMode === 'avatar' && avatarColor) {
    return normalizeHexColor(avatarColor, '#FF6B00');
  }
  return normalizeHexColor(settings.accentColor, '#FF6B00');
}

export function applyCubioXAccentToDom(rawHex: string, theme: CubioXThemeMode): void {
  if (typeof document === 'undefined') return;
  const accent = normalizeHexColor(rawHex, '#FF6B00');
  const root = document.documentElement;
  const accentLight = mixHex(accent, '#FFFFFF', 0.72);
  const accentDark = mixHex(accent, '#000000', 0.78);
  const accentFg = getContrastText(accent);

  // 100% solid flat surfaces — NO gradients
  const bg =
    theme === 'dark'
      ? mixHex(accent, '#141414', 0.36)
      : mixHex(accent, '#FFFFFF', 0.26);
  const header =
    theme === 'dark'
      ? mixHex(bg, '#000000', 0.84)
      : mixHex(accent, '#FFFFFF', 0.16);
  const surface =
    theme === 'dark'
      ? mixHex(accent, '#1A1A1A', 0.22)
      : '#FFFFFF';
  const surfaceHover =
    theme === 'dark'
      ? mixHex(accent, '#242424', 0.34)
      : mixHex(accent, '#FFFFFF', 0.14);
  const border =
    theme === 'dark'
      ? mixHex(accent, '#FFFFFF', 0.72)
      : mixHex(accent, '#000000', 0.82);
  const text = theme === 'dark' ? '#FFFFFF' : '#181410';
  const muted = theme === 'dark' ? 'rgba(255,255,255,0.72)' : 'rgba(24,20,16,0.68)';

  const [ar, ag, ab] = hexToRgb(accent);
  root.style.setProperty('--cx-accent', accent);
  root.style.setProperty('--cx-accent-light', accentLight);
  root.style.setProperty('--cx-accent-dark', accentDark);
  root.style.setProperty('--cx-accent-fg', accentFg);
  root.style.setProperty('--cx-accent-soft', `rgba(${ar}, ${ag}, ${ab}, ${theme === 'dark' ? 0.28 : 0.16})`);
  root.style.setProperty('--cx-bg', bg);
  root.style.setProperty('--cx-header', header);
  root.style.setProperty('--cx-surface', surface);
  root.style.setProperty('--cx-surface-hover', surfaceHover);
  root.style.setProperty('--cx-border', border);
  root.style.setProperty('--cx-border-soft', `rgba(${ar}, ${ag}, ${ab}, ${theme === 'dark' ? 0.45 : 0.38})`);
  root.style.setProperty('--cx-text', text);
  root.style.setProperty('--cx-muted', muted);
  root.style.setProperty('--color-cubiox-orange', accent);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = bg;
  }
}

export function applyCubioXThemeToDom(theme: CubioXThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = theme === 'dark' ? '#111113' : '#F4F4F6';
  }
}

export function getCubioXOSSettings(): CubioXOSSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        brightness: Math.max(20, Math.min(100, Number(parsed.brightness ?? 100))),
        volume: Math.max(0, Math.min(100, Number(parsed.volume ?? 80))),
        wifiEnabled: parsed.wifiEnabled !== false,
        bluetoothEnabled: parsed.bluetoothEnabled !== false,
        accentMode: parsed.accentMode === 'custom' ? 'custom' : 'avatar',
        accentColor: normalizeHexColor(parsed.accentColor, '#FF6B00'),
      };
    }
  } catch {}
  return { ...DEFAULT_SETTINGS };
}

export function saveCubioXOSSettings(patch: Partial<CubioXOSSettings>): CubioXOSSettings {
  const prev = getCubioXOSSettings();
  const next: CubioXOSSettings = {
    ...prev,
    ...patch,
    brightness: Math.max(20, Math.min(100, Number(patch.brightness ?? prev.brightness))),
    volume: Math.max(0, Math.min(100, Number(patch.volume ?? prev.volume))),
    accentMode: patch.accentMode === 'custom' ? 'custom' : patch.accentMode === 'avatar' ? 'avatar' : prev.accentMode,
    accentColor: normalizeHexColor(patch.accentColor ?? prev.accentColor, '#FF6B00'),
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {}

  if (patch.theme !== undefined) {
    applyCubioXThemeToDom(next.theme);
  }
  if (patch.brightness !== undefined) {
    try {
      void window.cubioxOS?.setBrightness?.(next.brightness);
    } catch {}
  }
  if (patch.volume !== undefined) {
    try {
      void window.cubioxOS?.setVolume?.(next.volume);
    } catch {}
    if (next.volume === 0 && !sounds.getMuted()) {
      sounds.toggleMute();
    } else if (next.volume > 0 && sounds.getMuted()) {
      sounds.toggleMute();
    }
  }
  if (patch.wifiEnabled !== undefined) {
    try {
      void window.cubioxOS?.setWifi?.(next.wifiEnabled);
    } catch {}
  }
  if (patch.bluetoothEnabled !== undefined) {
    try {
      void window.cubioxOS?.setBluetooth?.(next.bluetoothEnabled);
    } catch {}
  }

  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
  return next;
}

export function useCubioXOSSettings(): CubioXOSSettings {
  const [settings, setSettings] = useState<CubioXOSSettings>(() => getCubioXOSSettings());
  useEffect(() => {
    applyCubioXThemeToDom(settings.theme);
    const handler = () => setSettings(getCubioXOSSettings());
    window.addEventListener(SETTINGS_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);
  return settings;
}

export async function triggerCubioXPower(
  action: 'shutdown' | 'reboot' | 'sleep' | 'quit'
): Promise<boolean> {
  if (!window.cubioxOS?.power) return false;
  try {
    const res = await window.cubioxOS.power(action);
    return res !== false;
  } catch {
    return false;
  }
}

export function isRunningInElectron(): boolean {
  return Boolean(window.cubioxOS?.isElectron);
}

// =========================================================================
// Switch-Style Multi-User Console Profiles
// =========================================================================

function isAuthenticatedProfile(p: CubioXConsoleProfile | null | undefined): p is CubioXConsoleProfile {
  return Boolean(
    p &&
      typeof p.profileId === 'string' &&
      p.profileId.trim() &&
      p.authSession &&
      p.authSession.authenticated === true
  );
}

function readConsoleProfilesRaw(): CubioXConsoleProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(isAuthenticatedProfile);
    if (valid.length !== parsed.length) {
      // Auto-prune stale unauthenticated ghost entries so tapping them never kicks to login
      localStorage.setItem(PROFILES_KEY, JSON.stringify(valid.slice(0, 12)));
    }
    return valid;
  } catch {
    return [];
  }
}

function writeConsoleProfilesRaw(list: CubioXConsoleProfile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(list.filter(isAuthenticatedProfile).slice(0, 12)));
    window.dispatchEvent(new CustomEvent(PROFILES_EVENT));
  } catch {}
}

export function captureCurrentProfileSnapshot(): CubioXConsoleProfile | null {
  const authSession = getStoredAuthSession();
  if (!authSession || !authSession.authenticated) return null;
  const profile = getMyProfile();
  const profileId = authSession.profileId || profile.id;
  if (!profileId) return null;
  let profileJson: string | null = null;
  let avatarJson: string | null = null;
  let partyPlayerId: string | null = null;
  let creatorId: string | null = null;
  try {
    profileJson = localStorage.getItem('cag_player_profile');
    avatarJson = localStorage.getItem('cag_player_avatar');
    partyPlayerId = localStorage.getItem('cag_party_player_id');
    creatorId = localStorage.getItem('cag_my_creator_id');
  } catch {}
  return {
    profileId,
    username: authSession.username || profile.name || 'Player',
    avatar: profile.avatar,
    isLocal: Boolean(authSession.isLocal || profile.isLocalAccount || profileId.startsWith('loc_')),
    lastActiveAt: new Date().toISOString(),
    authSession,
    profileJson,
    avatarJson,
    partyPlayerId,
    creatorId,
  };
}

export function syncCurrentProfileIntoConsoleList(): CubioXConsoleProfile[] {
  const snap = captureCurrentProfileSnapshot();
  const list = readConsoleProfilesRaw();
  if (!snap) return list;

  const idx = list.findIndex((p) => p.profileId === snap.profileId);
  const next =
    idx >= 0
      ? list.map((p, i) => (i === idx ? { ...p, ...snap } : p))
      : [snap, ...list];
  writeConsoleProfilesRaw(next);
  return next;
}

export function getConsoleProfiles(): CubioXConsoleProfile[] {
  const list = readConsoleProfilesRaw();
  const current = captureCurrentProfileSnapshot();
  if (!current) return list;
  const idx = list.findIndex((p) => p.profileId === current.profileId);
  if (idx >= 0) {
    return list.map((p, i) => (i === idx ? { ...p, ...current } : p));
  }
  return [current, ...list];
}

export function switchConsoleProfile(targetProfileId: string): CubioXConsoleProfile | null {
  // First save the outgoing active profile snapshot
  const list = syncCurrentProfileIntoConsoleList();
  const target = list.find((p) => p.profileId === targetProfileId);
  if (!target || !isAuthenticatedProfile(target)) {
    // Remove invalid ghost entry without ever wiping the user's current login session
    writeConsoleProfilesRaw(list.filter((p) => p.profileId !== targetProfileId));
    return null;
  }

  try {
    localStorage.setItem('cag_account_auth', JSON.stringify(target.authSession));
    if (target.profileJson) {
      localStorage.setItem('cag_player_profile', target.profileJson);
    } else {
      localStorage.setItem(
        'cag_player_profile',
        JSON.stringify({
          id: target.profileId,
          name: target.username,
          avatar: target.avatar,
          isPublic: !target.isLocal,
          isLocalAccount: target.isLocal,
          mapsCleared: 0,
          mapsCreated: 0,
          partiesPlayed: 0,
          partiesWon: 0,
          addonsCreated: 0,
          updatedAt: new Date().toISOString(),
        })
      );
    }
    if (target.avatarJson) {
      localStorage.setItem('cag_player_avatar', target.avatarJson);
    } else {
      localStorage.setItem('cag_player_avatar', JSON.stringify(target.avatar));
    }
    localStorage.setItem('cag_party_player_id', target.partyPlayerId || target.profileId);
    localStorage.setItem('cag_my_creator_id', target.creatorId || target.profileId);
  } catch {}

  const updated = list.map((p) =>
    p.profileId === targetProfileId ? { ...p, lastActiveAt: new Date().toISOString() } : p
  );
  writeConsoleProfilesRaw(updated);

  window.dispatchEvent(new CustomEvent('cag_profile_update'));
  window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  window.dispatchEvent(new CustomEvent('cag_maps_updated'));
  window.dispatchEvent(new CustomEvent(CUSTOM_APPS_EVENT));
  return target;
}

export function removeConsoleProfile(targetProfileId: string): CubioXConsoleProfile[] {
  const list = readConsoleProfilesRaw();
  const next = list.filter((p) => p.profileId !== targetProfileId);
  writeConsoleProfilesRaw(next);
  return next;
}

export function useConsoleProfiles(): CubioXConsoleProfile[] {
  const [profiles, setProfiles] = useState<CubioXConsoleProfile[]>(() =>
    syncCurrentProfileIntoConsoleList()
  );

  useEffect(() => {
    const sync = () => setProfiles(syncCurrentProfileIntoConsoleList());
    const readOnly = () => setProfiles(readConsoleProfilesRaw());
    window.addEventListener(PROFILES_EVENT, readOnly);
    window.addEventListener('cag_profile_update', sync);
    window.addEventListener('cag_auth_changed', sync);
    return () => {
      window.removeEventListener(PROFILES_EVENT, readOnly);
      window.removeEventListener('cag_profile_update', sync);
      window.removeEventListener('cag_auth_changed', sync);
    };
  }, []);

  return profiles;
}

// =========================================================================
// Custom Added Console Apps / URLs (saved per user profile)
// =========================================================================

function getCustomAppsStorageKey(profileId?: string): string {
  const pid = profileId || getMyProfile().id || 'default';
  return `${CUSTOM_APPS_PREFIX}${pid}`;
}

export function getCustomApps(profileId?: string): CubioXCustomApp[] {
  try {
    const raw = localStorage.getItem(getCustomAppsStorageKey(profileId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((a) => a && typeof a.id === 'string' && typeof a.title === 'string')
      : [];
  } catch {
    return [];
  }
}

export function addCustomApp(
  app: Omit<CubioXCustomApp, 'id' | 'createdAt'>,
  profileId?: string
): CubioXCustomApp[] {
  const existing = getCustomApps(profileId);
  const next: CubioXCustomApp[] = [
    ...existing,
    {
      ...app,
      id: `cxapp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    },
  ];
  try {
    localStorage.setItem(getCustomAppsStorageKey(profileId), JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new CustomEvent(CUSTOM_APPS_EVENT));
  return next;
}

export function removeCustomApp(id: string, profileId?: string): CubioXCustomApp[] {
  const existing = getCustomApps(profileId);
  const next = existing.filter((a) => a.id !== id);
  try {
    localStorage.setItem(getCustomAppsStorageKey(profileId), JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new CustomEvent(CUSTOM_APPS_EVENT));
  return next;
}

export function useCustomApps(profileId?: string): CubioXCustomApp[] {
  const [apps, setApps] = useState<CubioXCustomApp[]>(() => getCustomApps(profileId));

  useEffect(() => {
    setApps(getCustomApps(profileId));
    const sync = () => setApps(getCustomApps(profileId));
    window.addEventListener(CUSTOM_APPS_EVENT, sync);
    window.addEventListener('cag_profile_update', sync);
    window.addEventListener('cag_auth_changed', sync);
    return () => {
      window.removeEventListener(CUSTOM_APPS_EVENT, sync);
      window.removeEventListener('cag_profile_update', sync);
      window.removeEventListener('cag_auth_changed', sync);
    };
  }, [profileId]);

  return apps;
}
