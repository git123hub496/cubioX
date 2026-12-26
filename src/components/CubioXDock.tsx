import React, { useEffect, useState } from 'react';
import { Home, Keyboard, MessageSquare, SlidersHorizontal, Wifi, WifiOff } from 'lucide-react';
import { subscribeChatUnreadState } from '../services/chatNotificationService';
import { sounds } from '../services/sound';

interface CubioXDockProps {
  isInsideApp: boolean;
  chatOpen: boolean;
  keyboardOpen: boolean;
  quickSettingsOpen: boolean;
  onGoHome: () => void;
  onToggleChat: () => void;
  onToggleKeyboard: () => void;
  onToggleQuickSettings: () => void;
}

export const CubioXDock: React.FC<CubioXDockProps> = ({
  isInsideApp,
  chatOpen,
  keyboardOpen,
  quickSettingsOpen,
  onGoHome,
  onToggleChat,
  onToggleKeyboard,
  onToggleQuickSettings,
}) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const unsub = subscribeChatUnreadState((state) => setUnreadCount(state.totalUnread));
    const syncTime = () =>
      setTimeStr(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const timer = window.setInterval(syncTime, 15000);
    const onOn = () => setOnline(true);
    const onOff = () => setOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      unsub();
      window.clearInterval(timer);
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  const dockBtnClass = (active: boolean) =>
    `relative min-w-[44px] h-10 px-2.5 sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 font-display font-semibold text-xs cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0 border ${
      active
        ? 'bg-[var(--cx-accent)] border-[var(--cx-accent)] text-[var(--cx-accent-fg)]'
        : 'bg-[var(--cx-surface)] hover:bg-[var(--cx-surface-hover)] border-[var(--cx-border-soft)] text-[var(--cx-text)]'
    }`;

  return (
    <div
      data-cubiox-dock="true"
      className="fixed bottom-0 inset-x-0 z-[90] min-h-14 pb-[env(safe-area-inset-bottom)] px-2.5 sm:px-5 flex items-center justify-between gap-2 bg-[var(--cx-header)] border-t border-[var(--cx-border-soft)] text-[var(--cx-text)] select-none"
    >
      {/* Left: single Home button when inside an app */}
      <div className="flex items-center gap-2 min-w-[46px] shrink-0">
        {isInsideApp ? (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onGoHome();
            }}
            className="min-w-[46px] h-10 px-3 rounded-xl bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] flex items-center justify-center gap-1.5 font-display font-bold text-xs cursor-pointer transition-transform active:scale-95"
            aria-label="CubioX Home"
            title="Return to CubioX Home"
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Home</span>
          </button>
        ) : (
          <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--cx-muted)]">
            {online ? <Wifi className="w-3.5 h-3.5 text-[var(--cx-accent)]" /> : <WifiOff className="w-3.5 h-3.5 text-rose-500" />}
            <span className="font-mono font-bold tabular-nums text-[var(--cx-text)]">
              {timeStr}
            </span>
          </div>
        )}
      </div>

      {/* Center: 3 Core System Dock Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onToggleChat();
          }}
          className={dockBtnClass(chatOpen)}
          aria-label="Global Chat"
          title="Global Chat"
        >
          <MessageSquare className="w-5 h-5" />
          <span className="hidden sm:inline">Chat</span>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] border-2 border-[var(--cx-header)] text-[10px] font-mono font-bold tabular-nums flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            sounds.playClick();
            onToggleKeyboard();
          }}
          className={dockBtnClass(keyboardOpen)}
          aria-label="On-Screen Keyboard"
          title="On-Screen Virtual Keyboard"
        >
          <Keyboard className="w-5 h-5" />
          <span className="hidden sm:inline">Keyboard</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onToggleQuickSettings();
          }}
          className={dockBtnClass(quickSettingsOpen)}
          aria-label="Quick Settings"
          title="Quick Settings"
        >
          <SlidersHorizontal className="w-5 h-5" />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>

      {/* Right: compact status / clock on mobile or when inside an app */}
      <div className="flex items-center justify-end gap-2 min-w-[48px] shrink-0 text-xs text-[var(--cx-muted)]">
        <span className="font-mono font-bold tabular-nums text-[var(--cx-text)] sm:hidden">
          {timeStr}
        </span>
        {isInsideApp && (
          <span className="hidden sm:inline-flex items-center gap-1.5 font-mono font-bold tabular-nums text-[var(--cx-text)]">
            {online ? <Wifi className="w-3.5 h-3.5 text-[var(--cx-accent)]" /> : <WifiOff className="w-3.5 h-3.5 text-rose-500" />}
            <span>{timeStr}</span>
          </span>
        )}
      </div>
    </div>
  );
};
