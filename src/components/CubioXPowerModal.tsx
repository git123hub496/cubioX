import React, { useEffect, useState } from 'react';
import {
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Power,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  isRunningInElectron,
  triggerCubioXPower,
} from '../services/cubioxOSService';
import { sounds } from '../services/sound';

interface CubioXPowerModalProps {
  open: boolean;
  onClose: () => void;
  onSleep: () => void;
}

export const CubioXPowerModal: React.FC<CubioXPowerModalProps> = ({
  open,
  onClose,
  onSleep,
}) => {
  const [confirmAction, setConfirmAction] = useState<
    null | 'shutdown' | 'reboot' | 'quit'
  >(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const inElectron = isRunningInElectron();

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  useEffect(() => {
    if (!open) {
      setConfirmAction(null);
      setStatusMessage('');
      setBusy(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleFullscreen = async () => {
    sounds.playClick();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
      setStatusMessage('');
    } catch {
      setStatusMessage('Fullscreen was blocked by your browser.');
    }
  };

  const handleSleep = async () => {
    sounds.playClick();
    setBusy(true);
    if (inElectron) {
      await triggerCubioXPower('sleep');
    }
    setBusy(false);
    onClose();
    onSleep();
  };

  const executeConfirmedPower = async (
    action: 'shutdown' | 'reboot' | 'quit'
  ) => {
    sounds.playClick();
    setBusy(true);
    setStatusMessage('');

    if (inElectron) {
      const ok = await triggerCubioXPower(action);
      setBusy(false);
      if (!ok) {
        setStatusMessage(
          action === 'quit'
            ? 'Could not exit kiosk automatically. Press Ctrl+Shift+Q.'
            : `OS ${action} was denied. On Raspberry Pi, allow passwordless systemctl or run setup-pi.sh.`
        );
        setConfirmAction(null);
      } else {
        onClose();
      }
      return;
    }

    // Real browser fallbacks — never pretend to shut down OS from a sandboxed tab
    setBusy(false);
    setConfirmAction(null);
    if (action === 'quit') {
      window.close();
      setStatusMessage(
        'Your browser prevented closing this tab automatically. Use your window close button or run CubioX via Electron on Raspberry Pi.'
      );
    } else if (action === 'reboot') {
      window.location.reload();
    } else {
      setStatusMessage(
        'Browsers block shutting down your PC directly for security. Use Sleep Display here, or install CubioX with setup-pi.sh on Raspberry Pi for real OS poweroff/reboot.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[96] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#F4F4F6] dark:bg-[#1C1C21] text-[#111113] dark:text-white border border-black/10 dark:border-white/12 shadow-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FF6B00]/15 text-[#FF6B00] flex items-center justify-center">
              <Power className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg">Power Options</h2>
              <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
                {inElectron
                  ? 'Native Raspberry Pi OS power controls'
                  : 'Console session & display controls'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-black/6 dark:bg-white/10 hover:bg-black/12 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
            aria-label="Close power menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-800 dark:text-amber-200 leading-relaxed">
            {statusMessage}
          </div>
        )}

        {confirmAction ? (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/35 space-y-4">
            <div className="space-y-1">
              <div className="font-display font-bold text-base">
                {confirmAction === 'shutdown'
                  ? 'Shut down console?'
                  : confirmAction === 'reboot'
                  ? inElectron
                    ? 'Restart Raspberry Pi?'
                    : 'Reload CubioX?'
                  : 'Exit CubioX?'}
              </div>
              <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
                {confirmAction === 'shutdown'
                  ? inElectron
                    ? 'This powers off the hardware immediately using systemctl poweroff.'
                    : 'Browsers block OS shutdown — only Electron on Linux can power off hardware.'
                  : confirmAction === 'reboot'
                  ? inElectron
                    ? 'This restarts the system using systemctl reboot.'
                    : 'This refreshes the CubioX console session.'
                  : 'Close the CubioX application window.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmAction(null)}
                className="min-h-[48px] rounded-2xl bg-black/8 dark:bg-white/10 font-display font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executeConfirmedPower(confirmAction)}
                className="min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-sm cursor-pointer"
              >
                {busy ? 'Working...' : 'Confirm'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void handleSleep()}
              className="w-full min-h-[54px] px-4 rounded-2xl bg-white dark:bg-[#26262D] border border-black/8 dark:border-white/10 hover:border-[#FF6B00] flex items-center gap-3 text-left cursor-pointer transition-colors"
            >
              <Moon className="w-5 h-5 text-[#FF6B00] shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-sm">Sleep Mode</div>
                <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3]">
                  {inElectron
                    ? 'Turn off display backlight (DPMS / Wayland)'
                    : 'Blank screen with clock until tap or key'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              className="w-full min-h-[54px] px-4 rounded-2xl bg-white dark:bg-[#26262D] border border-black/8 dark:border-white/10 hover:border-[#FF6B00] flex items-center gap-3 text-left cursor-pointer transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-5 h-5 text-[#FF6B00] shrink-0" />
              ) : (
                <Maximize2 className="w-5 h-5 text-[#FF6B00] shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-sm">
                  {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                </div>
                <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3]">
                  Toggle distraction-free kiosk viewport
                </div>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  window.location.reload();
                }}
                className="min-h-[54px] px-4 rounded-2xl bg-white dark:bg-[#26262D] border border-black/8 dark:border-white/10 hover:border-[#FF6B00] flex items-center gap-2.5 text-left cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-[#FF6B00] shrink-0" />
                <span className="font-display font-bold text-sm">Reload</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmAction('quit');
                }}
                className="min-h-[54px] px-4 rounded-2xl bg-white dark:bg-[#26262D] border border-black/8 dark:border-white/10 hover:border-[#FF6B00] flex items-center gap-2.5 text-left cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4 text-[#FF6B00] shrink-0" />
                <span className="font-display font-bold text-sm">
                  {inElectron ? 'Exit Kiosk' : 'Close App'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmAction('reboot');
                }}
                className="min-h-[54px] px-4 rounded-2xl bg-white dark:bg-[#26262D] border border-black/8 dark:border-white/10 hover:border-amber-500 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="font-display font-bold text-sm">Restart</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setConfirmAction('shutdown');
                }}
                className="min-h-[54px] px-4 rounded-2xl bg-rose-600/10 dark:bg-rose-500/15 border border-rose-500/30 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Power className="w-4 h-4 shrink-0" />
                <span className="font-display font-bold text-sm">Shut Down</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
