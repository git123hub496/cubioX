import React, { useState } from 'react';
import {
  Bluetooth,
  BluetoothOff,
  Gamepad2,
  LogOut,
  Moon,
  Power,
  RefreshCw,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CubioXControllerModal } from './CubioXControllerModal';
import {
  CUBIOX_ACCENT_PRESETS,
  isRunningInElectron,
  normalizeHexColor,
  saveCubioXOSSettings,
  triggerCubioXPower,
  useCubioXOSSettings,
} from '../services/cubioxOSService';
import { useConsoleMode } from '../services/gamepadService';
import { sounds } from '../services/sound';

interface CubioXQuickSettingsProps {
  open: boolean;
  hasDock?: boolean;
  avatarColor?: string;
  onClose: () => void;
  onSleep: () => void;
  onOpenCubioSettings?: () => void;
}

export const CubioXQuickSettings: React.FC<CubioXQuickSettingsProps> = ({
  open,
  hasDock = true,
  avatarColor,
  onClose,
  onSleep,
  onOpenCubioSettings,
}) => {
  const settings = useCubioXOSSettings();
  const safeAvatarHex = normalizeHexColor(avatarColor, '#FF6B00');
  const [confirmPower, setConfirmPower] = useState<'shutdown' | 'reboot' | 'quit' | null>(null);
  const [powerNotice, setPowerNotice] = useState<string>('');
  const [showControllers, setShowControllers] = useState(false);
  const [online] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const controllerConnected = useConsoleMode();
  const inElectron = isRunningInElectron();

  if (!open && !showControllers) return null;

  const handlePower = async (action: 'shutdown' | 'reboot' | 'quit') => {
    sounds.playClick();
    setPowerNotice('');
    if (inElectron) {
      const ok = await triggerCubioXPower(action);
      if (!ok) {
        setPowerNotice(
          action === 'quit'
            ? 'Could not exit kiosk automatically. Press Ctrl+Shift+Q.'
            : `OS ${action} was denied. Allow passwordless systemctl on Raspberry Pi.`
        );
        setConfirmPower(null);
      } else {
        setConfirmPower(null);
        onClose();
      }
    } else if (action === 'reboot') {
      window.location.reload();
    } else if (action === 'quit') {
      window.close();
      setConfirmPower(null);
      setPowerNotice('Browser blocked closing this tab automatically.');
    } else {
      setConfirmPower(null);
      setPowerNotice('Browsers block OS shutdown. Use Sleep Screen here or run via Electron on Raspberry Pi.');
    }
  };

  if (showControllers) {
    return (
      <CubioXControllerModal
        open={showControllers}
        onClose={() => setShowControllers(false)}
      />
    );
  }

  return (
    <div
      className={`fixed inset-0 ${hasDock ? 'bottom-14' : 'bottom-0'} z-[95] flex items-end justify-end p-3 sm:p-5 bg-black/40 backdrop-blur-[2px]`}
      onClick={() => {
        setConfirmPower(null);
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] text-[#111113] dark:text-[#F4F4F6] border border-black/10 dark:border-white/10 shadow-2xl p-5 space-y-5 max-h-[82vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg">Quick Settings</h2>
            <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
              {inElectron ? 'Raspberry Pi Console Controls' : 'Display, Audio & Power'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
            aria-label="Close quick settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dark / Light Mode Segmented Toggle */}
        <div>
          <div className="text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-2">
            Appearance
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/6 dark:bg-white/6">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                saveCubioXOSSettings({ theme: 'dark' });
              }}
              className={`min-h-[46px] rounded-xl text-sm font-display font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                settings.theme === 'dark'
                  ? 'bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] shadow'
                  : 'text-[#5F5F69] dark:text-[#9A9AA3]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                saveCubioXOSSettings({ theme: 'light' });
              }}
              className={`min-h-[46px] rounded-xl text-sm font-display font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                settings.theme === 'light'
                  ? 'bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] shadow'
                  : 'text-[#5F5F69] dark:text-[#9A9AA3]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </button>
          </div>
        </div>

        {/* Adaptive Solid Theme Color */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#5F5F69] dark:text-[#9A9AA3]">Theme Color</span>
            <span className="font-mono font-bold">
              {settings.accentMode === 'avatar' ? `Avatar (${safeAvatarHex})` : settings.accentColor}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                saveCubioXOSSettings({ accentMode: 'avatar' });
              }}
              className={`flex-1 min-h-[42px] px-3 rounded-xl border text-xs font-display font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                settings.accentMode === 'avatar'
                  ? 'bg-[var(--cx-accent)] border-[var(--cx-accent)] text-[var(--cx-accent-fg)]'
                  : 'bg-white dark:bg-[#222228] border-black/10 dark:border-white/10'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/70 shrink-0"
                style={{ backgroundColor: safeAvatarHex }}
              />
              <span>Match Avatar</span>
            </button>
            <label
              title="Pick custom solid color"
              className="w-11 h-[42px] rounded-xl border border-black/15 dark:border-white/15 overflow-hidden cursor-pointer shrink-0 flex items-center justify-center bg-white dark:bg-[#222228]"
            >
              <input
                type="color"
                aria-label="Custom theme color"
                value={settings.accentMode === 'avatar' ? safeAvatarHex : settings.accentColor}
                onChange={(e) =>
                  saveCubioXOSSettings({ accentMode: 'custom', accentColor: e.target.value })
                }
                className="w-12 h-12 -m-2 cursor-pointer border-0 bg-transparent"
              />
            </label>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {CUBIOX_ACCENT_PRESETS.map((preset) => {
              const isSelected =
                settings.accentMode === 'custom' &&
                settings.accentColor.toUpperCase() === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.label}
                  aria-label={`${preset.label} theme color`}
                  onClick={() => {
                    sounds.playClick();
                    saveCubioXOSSettings({ accentMode: 'custom', accentColor: preset.hex });
                  }}
                  className={`h-7 rounded-lg cursor-pointer transition-transform active:scale-90 ${
                    isSelected
                      ? 'ring-2 ring-offset-2 ring-offset-[#F4F4F6] dark:ring-offset-[#18181C] ring-black dark:ring-white scale-105'
                      : 'opacity-90 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Brightness Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#5F5F69] dark:text-[#9A9AA3]">
              <Sun className="w-4 h-4 text-[#FF6B00]" />
              Brightness
            </span>
            <span className="font-mono font-bold tabular-nums">{settings.brightness}%</span>
          </div>
          <input
            type="range"
            min={20}
            max={100}
            value={settings.brightness}
            onChange={(e) => saveCubioXOSSettings({ brightness: Number(e.target.value) })}
            className="w-full h-3 rounded-full accent-[var(--cx-accent)] cursor-pointer"
            aria-label="Screen Brightness"
          />
        </div>

        {/* Volume Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                saveCubioXOSSettings({ volume: settings.volume === 0 ? 80 : 0 });
              }}
              className="inline-flex items-center gap-1.5 text-[#5F5F69] dark:text-[#9A9AA3] hover:text-[#FF6B00] cursor-pointer"
            >
              {settings.volume === 0 ? (
                <VolumeX className="w-4 h-4 text-[#FF6B00]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#FF6B00]" />
              )}
              <span>Volume</span>
            </button>
            <span className="font-mono font-bold tabular-nums">
              {settings.volume === 0 ? 'Muted' : `${settings.volume}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.volume}
            onChange={(e) => saveCubioXOSSettings({ volume: Number(e.target.value) })}
            className="w-full h-3 rounded-full accent-[#FF6B00] cursor-pointer"
            aria-label="System Volume"
          />
        </div>

        {/* Wi-Fi & Bluetooth Toggles */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              saveCubioXOSSettings({ wifiEnabled: !settings.wifiEnabled });
            }}
            className={`min-h-[64px] px-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors ${
              settings.wifiEnabled
                ? 'bg-[var(--cx-accent)] border-[var(--cx-accent)] text-[var(--cx-accent-fg)]'
                : 'bg-white dark:bg-[#222228] border-black/10 dark:border-white/10'
            }`}
          >
            {settings.wifiEnabled ? (
              <Wifi className="w-5 h-5 shrink-0" />
            ) : (
              <WifiOff className="w-5 h-5 shrink-0 opacity-60" />
            )}
            <div className="min-w-0">
              <div className="font-display font-bold text-sm">Wi-Fi</div>
              <div className="text-[11px] opacity-85 truncate">
                {settings.wifiEnabled ? (online ? 'Connected' : 'Searching') : 'Off'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              saveCubioXOSSettings({ bluetoothEnabled: !settings.bluetoothEnabled });
            }}
            className={`min-h-[64px] px-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors ${
              settings.bluetoothEnabled
                ? 'bg-[var(--cx-accent)] border-[var(--cx-accent)] text-[var(--cx-accent-fg)]'
                : 'bg-white dark:bg-[#222228] border-black/10 dark:border-white/10'
            }`}
          >
            {settings.bluetoothEnabled ? (
              <Bluetooth className="w-5 h-5 shrink-0" />
            ) : (
              <BluetoothOff className="w-5 h-5 shrink-0 opacity-60" />
            )}
            <div className="min-w-0">
              <div className="font-display font-bold text-sm">Bluetooth</div>
              <div className="text-[11px] opacity-85 truncate">
                {settings.bluetoothEnabled ? 'On' : 'Off'}
              </div>
            </div>
          </button>
        </div>

        {/* Power Options */}
        <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-2.5">
          <div className="text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3]">Power</div>
          {powerNotice && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-800 dark:text-amber-200 leading-relaxed">
              {powerNotice}
            </div>
          )}
          {confirmPower ? (
            <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 space-y-2.5">
              <div className="text-xs font-semibold">
                {confirmPower === 'shutdown'
                  ? 'Shut down the CubioX console?'
                  : confirmPower === 'reboot'
                  ? inElectron
                    ? 'Restart the Raspberry Pi?'
                    : 'Reload the CubioX console?'
                  : 'Exit the CubioX app window?'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmPower(null)}
                  className="min-h-[44px] rounded-xl bg-black/8 dark:bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handlePower(confirmPower)}
                  className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onClose();
                  onSleep();
                }}
                className="min-h-[48px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-[#FF6B00] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Moon className="w-4 h-4 text-[#FF6B00]" />
                <span>Sleep Screen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  window.location.reload();
                }}
                className="min-h-[48px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-[#FF6B00] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#FF6B00]" />
                <span>Reload CubioX</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmPower('reboot');
                }}
                className="min-h-[48px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-[#FF6B00] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#FF6B00]" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmPower('shutdown');
                }}
                className="min-h-[48px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-rose-500 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Power className="w-4 h-4" />
                <span>Shutdown</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmPower('quit');
                }}
                className="col-span-2 min-h-[44px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-[#FF6B00] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#FF6B00]" />
                <span>{inElectron ? 'Exit Kiosk' : 'Close App'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Controller Tester & Remap Shortcut */}
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setShowControllers(true);
          }}
          className="w-full min-h-[46px] px-3 rounded-2xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 hover:border-[#FF6B00] text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Gamepad2 className={`w-4 h-4 ${controllerConnected ? 'text-emerald-500' : 'text-[#FF6B00]'}`} />
            <span>Controllers & Remap</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              controllerConnected
                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                : 'bg-black/6 dark:bg-white/10 text-[#5F5F69] dark:text-[#9A9AA3]'
            }`}
          >
            {controllerConnected ? 'Connected' : 'Setup'}
          </span>
        </button>

        {onOpenCubioSettings && (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
              onOpenCubioSettings();
            }}
            className="w-full min-h-[46px] rounded-2xl bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/14 text-xs font-semibold cursor-pointer"
          >
            Open Full Game Settings
          </button>
        )}
      </div>
    </div>
  );
};
