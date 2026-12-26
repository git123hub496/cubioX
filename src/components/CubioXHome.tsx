import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Compass,
  FileText,
  Gamepad2,
  Globe,
  Grid,
  HelpCircle,
  IdCard,
  Keyboard,
  Layers,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Music,
  Palette,
  PawPrint,
  Pencil,
  Pickaxe,
  Play,
  Plus,
  Power,
  Puzzle,
  Server,
  Settings,
  Sparkles,
  Star,
  Store,
  Swords,
  Terminal,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Video,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { CubioXIcon } from './CubioXLogo';
import { AvatarRenderer } from './AvatarRenderer';
import { AvatarCustomizer } from './AvatarCustomizer';
import { PaperWhiteAppView } from './PaperWhiteAppView';
import { CubioXControllerModal } from './CubioXControllerModal';
import { CubioXPowerModal } from './CubioXPowerModal';
import {
  CubioXConsoleProfile,
  CubioXCustomApp,
  addCustomApp,
  removeConsoleProfile,
  removeCustomApp,
  switchConsoleProfile,
  useConsoleProfiles,
  useCustomApps,
} from '../services/cubioxOSService';
import {
  PAPERWHITE_TOTAL_LEVELS,
  getPaperWhiteProgress,
} from '../services/paperWhiteCampaign';
import {
  NEWWORLD_CHAPTERS,
  NEWWORLD_TOTAL_LEVELS,
  getNewWorldLevels,
  getNewWorldProgress,
} from '../services/newWorldCampaign';
import {
  RETRO_TOTAL_LEVELS,
  RETRO_WORLDS,
  getRetroLevels,
  getRetroProgress,
  getRetroStageCode,
} from '../services/retroCampaign';
import { ZUBIO_TOTAL_STAGES, getZubioProgress } from '../services/zubioCampaign';
import { getLocalMaps, getMyCreatorId, getCurrentUsername, fetchUserMaps } from '../services/mapStorage';
import { clearStoredAuthSession, getStoredAuthSession } from '../services/authService';
import { subscribeChatUnreadState } from '../services/chatNotificationService';
import { isInputCaptureActive } from '../services/controlsService';
import { useConsoleMode } from '../services/gamepadService';
import { sounds } from '../services/sound';

export interface CubioXHomeProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onStartEditor: (mapToOpen?: GameMap | null) => void;
  onOpenExplore: () => void;
  onOpenCubioProfile: () => void;
  onOpenZubio: () => void;
  onPlayMap: (map: GameMap) => void;
  onOpenSurvive: () => void;
  onOpenLeaderboards: () => void;
  onOpenPets: (tab?: 'storage' | 'eggs' | 'shop' | 'gifts') => void;
  onOpenMarket: () => void;
  onOpenSoundEditor: () => void;
  onOpenWifiParty: () => void;
  onOpenSplitScreen: () => void;
  onOpenMashups: () => void;
  onOpenServers: () => void;
  onOpenAddon: () => void;
  onOpenExtensions: () => void;
  onOpenPlugins: () => void;
  onOpenPassport: () => void;
  onOpenWiki: () => void;
  onOpenForums: () => void;
  onOpenFeedback: () => void;
  onOpenWorlds: () => void;
  onCreateWorld: () => void;
  onOpenCustomUrl: (app: CubioXCustomApp) => void;
  onOpenAddAccountModal: () => void;
  onOpenQuickSettings: () => void;
  onOpenGlobalChat: () => void;
  onToggleKeyboard?: () => void;
  onSleep?: () => void;
  forceRetroOpen?: boolean;
  onExitRetroRoute?: () => void;
  overlayOpen?: boolean;
}

type BuiltInShortcutKey =
  | 'explore'
  | 'survive'
  | 'leaderboards'
  | 'pets'
  | 'market'
  | 'sound-editor'
  | 'party'
  | 'split-screen'
  | 'mashups'
  | 'servers'
  | 'addon'
  | 'extensions'
  | 'plugins'
  | 'passport'
  | 'wiki'
  | 'forums'
  | 'feedback'
  | 'worlds'
  | 'cubio'
  | 'zubio';

interface LauncherTile {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  kind: 'core' | 'custom' | 'add';
  customApp?: CubioXCustomApp;
  icon: React.ReactNode;
  badgeText?: string;
  onLaunch: () => void;
}

const CUSTOM_COLORS = [
  '#FF6B00',
  '#E11D48',
  '#0EA5E9',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#3F3F46',
];

const CUSTOM_ICONS: Array<{ key: CubioXCustomApp['iconKey']; label: string; Icon: React.FC<{ className?: string }> }> = [
  { key: 'globe', label: 'Web', Icon: Globe },
  { key: 'gamepad', label: 'Game', Icon: Gamepad2 },
  { key: 'code', label: 'Code', Icon: Code2 },
  { key: 'music', label: 'Music', Icon: Music },
  { key: 'video', label: 'Video', Icon: Video },
  { key: 'book', label: 'Docs', Icon: BookOpen },
  { key: 'compass', label: 'Explore', Icon: Compass },
  { key: 'star', label: 'Star', Icon: Star },
  { key: 'terminal', label: 'Tool', Icon: Terminal },
  { key: 'layers', label: 'App', Icon: Layers },
];

const BUILTIN_SHORTCUTS: Array<{ key: BuiltInShortcutKey; label: string }> = [
  { key: 'survive', label: 'Survival Mode' },
  { key: 'leaderboards', label: 'Leaderboards' },
  { key: 'pets', label: 'Pets & Eggs' },
  { key: 'market', label: 'Pet Market' },
  { key: 'sound-editor', label: 'Sound Editor' },
  { key: 'party', label: 'Friends & Rooms' },
  { key: 'split-screen', label: '2P Split Screen' },
  { key: 'mashups', label: 'Mini Mashups' },
  { key: 'servers', label: 'Cubio Servers' },
  { key: 'addon', label: 'Add-ons' },
  { key: 'extensions', label: 'Extensions' },
  { key: 'plugins', label: 'Plugins' },
  { key: 'worlds', label: 'Explore Worlds' },
  { key: 'passport', label: 'Passport' },
  { key: 'wiki', label: 'Cubio Wiki' },
  { key: 'forums', label: 'Forums' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'cubio', label: 'Cubio Hub' },
  { key: 'zubio', label: 'Zubio World' },
];

function renderCustomIcon(iconKey: CubioXCustomApp['iconKey'], className: string) {
  const found = CUSTOM_ICONS.find((i) => i.key === iconKey);
  const Comp = found?.Icon || Globe;
  return <Comp className={className} />;
}

export const CubioXHome: React.FC<CubioXHomeProps> = ({
  avatar,
  onUpdateAvatar,
  onStartEditor,
  onOpenExplore,
  onOpenCubioProfile,
  onOpenZubio,
  onPlayMap,
  onOpenSurvive,
  onOpenLeaderboards,
  onOpenPets,
  onOpenMarket,
  onOpenSoundEditor,
  onOpenWifiParty,
  onOpenSplitScreen,
  onOpenMashups,
  onOpenServers,
  onOpenAddon,
  onOpenExtensions,
  onOpenPlugins,
  onOpenPassport,
  onOpenWiki,
  onOpenForums,
  onOpenFeedback,
  onOpenWorlds,
  onCreateWorld,
  onOpenCustomUrl,
  onOpenAddAccountModal,
  onOpenQuickSettings,
  onOpenGlobalChat,
  onToggleKeyboard,
  onSleep,
  forceRetroOpen = false,
  onExitRetroRoute,
  overlayOpen = false,
}) => {
  const myProfileId = getStoredAuthSession()?.profileId || getMyCreatorId();
  const consoleProfiles = useConsoleProfiles();
  const customApps = useCustomApps(myProfileId);

  const [focusedIndex, setFocusedIndex] = useState(0);
  const [nowTime, setNowTime] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Sub-modals inside the home launcher
  const [campaignModal, setCampaignModal] = useState<
    null | 'paperwhite' | 'retro' | 'newworld' | 'cubio-zubio'
  >(() => (forceRetroOpen ? 'retro' : null));
  const [showAllApps, setShowAllApps] = useState(false);
  const [showMyMaps, setShowMyMaps] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showControllers, setShowControllers] = useState(false);
  const [showPowerMenu, setShowPowerMenu] = useState(false);
  const controllerConnected = useConsoleMode();
  const [userMaps, setUserMaps] = useState<GameMap[]>(() => getLocalMaps());
  const [loadingMaps, setLoadingMaps] = useState(false);

  // Add Item Modal state
  const [newAppMode, setNewAppMode] = useState<'url' | 'app'>('url');
  const [newAppTitle, setNewAppTitle] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('https://');
  const [newAppTargetKey, setNewAppTargetKey] = useState<BuiltInShortcutKey>('survive');
  const [newAppColor, setNewAppColor] = useState('#FF6B00');
  const [newAppIcon, setNewAppIcon] = useState<CubioXCustomApp['iconKey']>('globe');
  const [addError, setAddError] = useState('');

  // Campaign progress
  const [pwProgress, setPwProgress] = useState(() => getPaperWhiteProgress());
  const [nwProgress, setNwProgress] = useState(() => getNewWorldProgress());
  const [retroProgress, setRetroProgress] = useState(() => getRetroProgress());
  const [zubioProgress, setZubioProgress] = useState(() => getZubioProgress('solo'));
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [focusZone, setFocusZone] = useState<'carousel' | 'actions'>('carousel');
  const [actionIndex, setActionIndex] = useState(0);

  useEffect(() => {
    if (forceRetroOpen) {
      setCampaignModal('retro');
      setRetroProgress(getRetroProgress());
    }
  }, [forceRetroOpen]);

  useEffect(() => {
    const unsubUnread = subscribeChatUnreadState((state) => setUnreadChatCount(state.totalUnread));
    const t = window.setInterval(() => setNowTime(new Date()), 15000);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const syncProgress = () => {
      setPwProgress(getPaperWhiteProgress());
      setNwProgress(getNewWorldProgress());
      setRetroProgress(getRetroProgress());
      setZubioProgress(getZubioProgress('solo'));
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('cag_paperwhite_progress_updated', syncProgress);
    window.addEventListener('cag_newworld_progress_updated', syncProgress);
    window.addEventListener('cag_retro_progress_updated', syncProgress);
    window.addEventListener('cag_zubio_progress_updated', syncProgress);
    return () => {
      unsubUnread();
      window.clearInterval(t);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('cag_paperwhite_progress_updated', syncProgress);
      window.removeEventListener('cag_newworld_progress_updated', syncProgress);
      window.removeEventListener('cag_retro_progress_updated', syncProgress);
      window.removeEventListener('cag_zubio_progress_updated', syncProgress);
    };
  }, []);

  const loadMaps = useCallback(async () => {
    setLoadingMaps(true);
    try {
      const maps = await fetchUserMaps(getCurrentUsername(), getMyCreatorId());
      setUserMaps(maps);
    } catch {
      setUserMaps(getLocalMaps());
    } finally {
      setLoadingMaps(false);
    }
  }, []);

  useEffect(() => {
    if (showMyMaps) {
      void loadMaps();
    }
  }, [showMyMaps, loadMaps]);

  const launchBuiltInShortcut = useCallback(
    (key: string) => {
      sounds.playClick();
      switch (key) {
        case 'explore':
          return onOpenExplore();
        case 'survive':
          return onOpenSurvive();
        case 'leaderboards':
          return onOpenLeaderboards();
        case 'pets':
          return onOpenPets('storage');
        case 'market':
          return onOpenMarket();
        case 'sound-editor':
          return onOpenSoundEditor();
        case 'party':
          return onOpenWifiParty();
        case 'split-screen':
          return onOpenSplitScreen();
        case 'mashups':
          return onOpenMashups();
        case 'servers':
          return onOpenServers();
        case 'addon':
          return onOpenAddon();
        case 'extensions':
          return onOpenExtensions();
        case 'plugins':
          return onOpenPlugins();
        case 'passport':
          return onOpenPassport();
        case 'wiki':
          return onOpenWiki();
        case 'forums':
          return onOpenForums();
        case 'feedback':
          return onOpenFeedback();
        case 'worlds':
          return onOpenWorlds();
        case 'cubio':
          return onOpenCubioProfile();
        case 'zubio':
          return onOpenZubio();
        default:
          return onOpenExplore();
      }
    },
    [
      onOpenExplore,
      onOpenSurvive,
      onOpenLeaderboards,
      onOpenPets,
      onOpenMarket,
      onOpenSoundEditor,
      onOpenWifiParty,
      onOpenSplitScreen,
      onOpenMashups,
      onOpenServers,
      onOpenAddon,
      onOpenExtensions,
      onOpenPlugins,
      onOpenPassport,
      onOpenWiki,
      onOpenForums,
      onOpenFeedback,
      onOpenWorlds,
      onOpenCubioProfile,
      onOpenZubio,
    ]
  );

  const pwCleared = Object.keys(pwProgress.clearedLevels).length;
  const nwCleared = Object.keys(nwProgress.clearedLevels).length;
  const retroCleared = Object.keys(retroProgress.clearedLevels).length;
  const zubioCleared = Object.keys(zubioProgress.clearedStages).length;

  const tiles: LauncherTile[] = useMemo(() => {
    const coreTiles: LauncherTile[] = [
      {
        id: 'core-cubio-community',
        title: 'Cubio Community',
        subtitle: 'Play, rate & remix player-made platformer maps',
        accent: '#FF6B00',
        kind: 'core',
        icon: (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#FF6B00] text-white relative overflow-hidden">
            <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/15" />
            <div className="absolute -left-5 -top-5 w-20 h-20 rounded-full bg-black/15" />
            <Compass className="w-16 h-16 stroke-[2.2] relative z-10" />
            <span className="mt-2.5 text-xs font-display font-bold tracking-wider uppercase opacity-95 relative z-10">
              Community
            </span>
          </div>
        ),
        onLaunch: () => {
          sounds.playClick();
          onOpenExplore();
        },
      },
      {
        id: 'core-paperwhite',
        title: 'PaperWhite',
        subtitle: `Minimal ink platformer campaign · ${pwCleared}/${PAPERWHITE_TOTAL_LEVELS} cleared`,
        accent: '#FAF5EA',
        kind: 'core',
        badgeText: `${pwCleared}/${PAPERWHITE_TOTAL_LEVELS}`,
        icon: (
          <div
            className="w-full h-full flex flex-col items-center justify-center text-[#1C1917] relative overflow-hidden border-2 border-[#1C1917]/20"
            style={{
              backgroundColor: '#FAF5EA',
              backgroundImage:
                'linear-gradient(90deg, transparent 24px, rgba(212,92,92,0.3) 24px, rgba(212,92,92,0.3) 26px, transparent 26px), repeating-linear-gradient(180deg, transparent 0px, transparent 19px, rgba(28,25,23,0.11) 19px, rgba(28,25,23,0.11) 20px)',
            }}
          >
            <div className="w-14 h-14 bg-white border-[3px] border-[#1C1917] rounded-md rotate-6 flex items-center justify-center relative shadow-[3px_3px_0_#1C1917]">
              <div className="w-2 h-2.5 bg-[#1C1917] rounded-xs mr-1.5" />
              <div className="w-2 h-2.5 bg-[#1C1917] rounded-xs" />
            </div>
            <span className="mt-3 text-xs font-mono font-bold tracking-widest uppercase text-[#1C1917]">
              PaperWhite
            </span>
          </div>
        ),
        onLaunch: () => {
          sounds.playClick();
          setCampaignModal('paperwhite');
        },
      },
      {
        id: 'core-retro',
        title: 'Retro',
        subtitle: `Classic pixel worlds & boss stages · ${retroCleared}/${RETRO_TOTAL_LEVELS} cleared`,
        accent: '#F59E0B',
        kind: 'core',
        badgeText: `${retroCleared}/${RETRO_TOTAL_LEVELS}`,
        icon: (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#1E1B24] text-[#FBBF24] relative overflow-hidden">
            <div className="grid grid-cols-5 gap-1 opacity-20 absolute inset-4 pointer-events-none">
              {Array.from({ length: 15 }).map((_, i) => (
                <div key={i} className="rounded-xs bg-[#FBBF24]" />
              ))}
            </div>
            <Gamepad2 className="w-16 h-16 stroke-[2.1] relative z-10" />
            <span className="mt-2.5 text-xs font-mono font-bold tracking-widest uppercase text-[#FEF3C7] relative z-10">
              RETRO
            </span>
          </div>
        ),
        onLaunch: () => {
          sounds.playClick();
          setCampaignModal('retro');
        },
      },
      {
        id: 'core-newworld',
        title: 'New World',
        subtitle: `5 story chapters across new biomes · ${nwCleared}/${NEWWORLD_TOTAL_LEVELS} cleared`,
        accent: '#10B981',
        kind: 'core',
        badgeText: `${nwCleared}/${NEWWORLD_TOTAL_LEVELS}`,
        icon: (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#064E3B] text-[#6EE7B7] relative overflow-hidden">
            <div className="absolute bottom-0 inset-x-0 h-14 bg-[#10B981]/25" />
            <MapIcon className="w-16 h-16 stroke-[2.1] relative z-10" />
            <span className="mt-2.5 text-xs font-display font-bold tracking-wider uppercase text-white relative z-10">
              New World
            </span>
          </div>
        ),
        onLaunch: () => {
          sounds.playClick();
          setCampaignModal('newworld');
        },
      },
      {
        id: 'core-cubio-zubio',
        title: 'Cubio & Zubio',
        subtitle: `Official twin adventures & mascot hub · ${zubioCleared}/${ZUBIO_TOTAL_STAGES} cleared`,
        accent: '#8B5CF6',
        kind: 'core',
        badgeText: `${zubioCleared}/${ZUBIO_TOTAL_STAGES}`,
        icon: (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#18181C] text-white relative overflow-hidden">
            <div className="flex items-center gap-2 relative z-10">
              <div className="w-11 h-11 rounded-xl bg-[#FF6B00] border-2 border-white/80 flex items-center justify-center shadow-lg -rotate-6">
                <div className="flex gap-1">
                  <span className="w-1.5 h-2.5 rounded-full bg-[#111113]" />
                  <span className="w-1.5 h-2.5 rounded-full bg-[#111113]" />
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#8B5CF6] border-2 border-white/80 flex items-center justify-center shadow-lg rotate-6">
                <div className="flex gap-1">
                  <span className="w-1.5 h-2.5 rounded-full bg-[#111113]" />
                  <span className="w-1.5 h-2.5 rounded-full bg-[#111113]" />
                </div>
              </div>
            </div>
            <span className="mt-3 text-xs font-display font-bold tracking-wider uppercase text-white/95 relative z-10">
              Cubio & Zubio
            </span>
          </div>
        ),
        onLaunch: () => {
          sounds.playClick();
          setCampaignModal('cubio-zubio');
        },
      },
    ];

    const customTiles: LauncherTile[] = customApps.map((app) => ({
      id: app.id,
      title: app.title,
      subtitle: app.targetType === 'url' ? app.target : `Cubio shortcut · ${app.target}`,
      accent: app.color || '#FF6B00',
      kind: 'custom',
      customApp: app,
      icon: (
        <div
          className="w-full h-full flex flex-col items-center justify-center text-white relative overflow-hidden"
          style={{ backgroundColor: app.color || '#FF6B00' }}
        >
          <div className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-white/15" />
          {renderCustomIcon(app.iconKey, 'w-14 h-14 relative z-10')}
          <span className="mt-2.5 px-3 text-xs font-display font-bold truncate max-w-full relative z-10">
            {app.title}
          </span>
        </div>
      ),
      onLaunch: () => {
        sounds.playClick();
        if (app.targetType === 'url') {
          onOpenCustomUrl(app);
        } else {
          launchBuiltInShortcut(app.target);
        }
      },
    }));

    return [...coreTiles, ...customTiles];
  }, [
    customApps,
    launchBuiltInShortcut,
    nwCleared,
    onOpenCustomUrl,
    onOpenExplore,
    pwCleared,
    retroCleared,
    zubioCleared,
  ]);

  const safeFocusedIndex = Math.min(focusedIndex, Math.max(0, tiles.length - 1));
  const activeTile = tiles[safeFocusedIndex] || tiles[0];

  useEffect(() => {
    const el = tileRefs.current[safeFocusedIndex];
    if (el && focusZone === 'carousel') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [safeFocusedIndex, focusZone]);

  // Keyboard & D-pad navigation for the Switch-style carousel & actions
  useEffect(() => {
    const anyModalOpen =
      overlayOpen ||
      Boolean(campaignModal) ||
      showAllApps ||
      showMyMaps ||
      showAddModal ||
      showProfileMenu ||
      showCustomizer ||
      showControllers ||
      showPowerMenu;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInputCaptureActive()) return;

      if (e.key === 'Escape') {
        if (campaignModal) {
          e.preventDefault();
          setCampaignModal(null);
          if (forceRetroOpen) onExitRetroRoute?.();
        } else if (showAllApps) {
          e.preventDefault();
          setShowAllApps(false);
        } else if (showMyMaps) {
          e.preventDefault();
          setShowMyMaps(false);
        } else if (showAddModal) {
          e.preventDefault();
          setShowAddModal(false);
        } else if (showProfileMenu) {
          e.preventDefault();
          setShowProfileMenu(false);
        } else if (showCustomizer) {
          e.preventDefault();
          setShowCustomizer(false);
        } else if (showControllers) {
          e.preventDefault();
          setShowControllers(false);
        } else if (showPowerMenu) {
          e.preventDefault();
          setShowPowerMenu(false);
        }
        return;
      }

      if (anyModalOpen) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        sounds.playClick();
        if (focusZone === 'carousel') {
          setFocusedIndex((prev) => Math.min(tiles.length - 1, prev + 1));
        } else {
          setActionIndex((prev) => Math.min(7, prev + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        sounds.playClick();
        if (focusZone === 'carousel') {
          setFocusedIndex((prev) => Math.max(0, prev - 1));
        } else {
          setActionIndex((prev) => Math.max(0, prev - 1));
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (focusZone === 'carousel') {
          sounds.playClick();
          setFocusZone('actions');
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (focusZone === 'actions') {
          sounds.playClick();
          setFocusZone('carousel');
        }
      } else if (e.key === 'Enter') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'button' || tag === 'input' || tag === 'textarea') return;
        e.preventDefault();
        if (focusZone === 'carousel') {
          activeTile?.onLaunch();
        } else {
          sounds.playClick();
          if (actionIndex === 0) onOpenGlobalChat();
          else if (actionIndex === 1) onStartEditor(null);
          else if (actionIndex === 2) setShowMyMaps(true);
          else if (actionIndex === 3) setShowControllers(true);
          else if (actionIndex === 4) onToggleKeyboard?.();
          else if (actionIndex === 5) setShowAllApps(true);
          else if (actionIndex === 6) onOpenQuickSettings();
          else setShowPowerMenu(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    actionIndex,
    activeTile,
    campaignModal,
    focusZone,
    forceRetroOpen,
    onExitRetroRoute,
    onOpenGlobalChat,
    onOpenQuickSettings,
    onSleep,
    onStartEditor,
    onToggleKeyboard,
    overlayOpen,
    showAddModal,
    showAllApps,
    showControllers,
    showCustomizer,
    showMyMaps,
    showPowerMenu,
    showProfileMenu,
    tiles.length,
  ]);

  const handleCarouselWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const scroller = carouselRef.current;
    if (!scroller) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scroller.scrollLeft += e.deltaY;
    }
  };

  const handleSwitchProfile = (profile: CubioXConsoleProfile) => {
    sounds.playClick();
    setShowProfileMenu(false);
    if (profile.profileId === myProfileId) {
      setShowProfileMenu((prev) => !prev);
      return;
    }
    const switched = switchConsoleProfile(profile.profileId);
    if (switched) {
      onUpdateAvatar(switched.avatar);
    }
  };

  const handleRemoveProfileFromConsole = (profileId: string) => {
    sounds.playErase();
    const remaining = removeConsoleProfile(profileId);
    if (profileId === myProfileId) {
      if (remaining.length > 0) {
        const next = switchConsoleProfile(remaining[0].profileId);
        if (next) onUpdateAvatar(next.avatar);
      } else {
        clearStoredAuthSession();
      }
    }
    setShowProfileMenu(false);
  };

  const handleSaveCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newAppTitle.trim();
    if (!title) {
      setAddError('Enter a name for your app or link.');
      return;
    }
    if (newAppMode === 'url') {
      const rawUrl = newAppUrl.trim();
      let normalized = rawUrl;
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = `https://${normalized}`;
      }
      try {
        new URL(normalized);
      } catch {
        setAddError('Please enter a valid web URL (example: https://example.com).');
        return;
      }
      addCustomApp(
        {
          title: title.slice(0, 32),
          targetType: 'url',
          target: normalized,
          color: newAppColor,
          iconKey: newAppIcon,
        },
        myProfileId
      );
    } else {
      addCustomApp(
        {
          title: title.slice(0, 32),
          targetType: 'app',
          target: newAppTargetKey,
          color: newAppColor,
          iconKey: newAppIcon,
        },
        myProfileId
      );
    }
    sounds.playClick();
    setShowAddModal(false);
  };

  const activeClock = nowTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const retroLevels = useMemo(() => getRetroLevels(), []);
  const newWorldLevels = useMemo(() => getNewWorldLevels(), []);

  const allAppsCatalog = useMemo(
    () => [
      { id: 'explore', label: 'Cubio Community', desc: 'Play & remix maps', icon: Compass, action: onOpenExplore },
      { id: 'survive', label: 'Survival', desc: '2D cloud biomes', icon: Pickaxe, action: onOpenSurvive },
      { id: 'worlds', label: 'Worlds', desc: 'Multi-stage courses', icon: Globe, action: onOpenWorlds },
      { id: 'create-world', label: 'World Builder', desc: 'Create a world', icon: MapIcon, action: onCreateWorld },
      { id: 'leaderboards', label: 'Leaderboards', desc: 'Records & times', icon: Trophy, action: onOpenLeaderboards },
      { id: 'pets', label: 'Pets & Eggs', desc: 'Hatch & equip', icon: PawPrint, action: () => onOpenPets('storage') },
      { id: 'market', label: 'Pet Market', desc: 'Stands & trading', icon: Store, action: onOpenMarket },
      { id: 'sound', label: 'Sound Editor', desc: 'Music & voices', icon: Music, action: onOpenSoundEditor },
      { id: 'party', label: 'Friends & Rooms', desc: 'Wi-Fi & online co-op', icon: Users, action: onOpenWifiParty },
      { id: 'split', label: '2P Split Screen', desc: 'Local multiplayer', icon: Gamepad2, action: onOpenSplitScreen },
      { id: 'mashups', label: 'Mini Mashups', desc: 'Random 1v1 race', icon: Swords, action: onOpenMashups },
      { id: 'servers', label: 'Cubio Servers', desc: 'Local Wi-Fi servers', icon: Server, action: onOpenServers },
      { id: 'addon', label: 'Add-ons', desc: 'Blocks & themes', icon: Puzzle, action: onOpenAddon },
      { id: 'extensions', label: 'Extensions', desc: 'Expansion packs', icon: Layers, action: onOpenExtensions },
      { id: 'plugins', label: 'Plugins', desc: 'Custom scripts', icon: Code2, action: onOpenPlugins },
      { id: 'passport', label: 'Passport', desc: 'Stamps & profile', icon: IdCard, action: onOpenPassport },
      { id: 'wiki', label: 'Cubio Wiki', desc: 'Guides & blocks', icon: BookOpen, action: onOpenWiki },
      { id: 'forums', label: 'Forums', desc: 'Ask & answer', icon: HelpCircle, action: onOpenForums },
      { id: 'feedback', label: 'Feedback', desc: 'Ideas & reports', icon: MessageSquare, action: onOpenFeedback },
      { id: 'chat', label: 'Global Chat', desc: 'Slide-over chat', icon: MessageSquare, action: onOpenGlobalChat },
      { id: 'controllers', label: 'Controllers', desc: 'Live tester & remap', icon: Gamepad2, action: () => setShowControllers(true) },
      { id: 'avatar', label: 'Avatar', desc: 'Customize square', icon: Palette, action: () => setShowCustomizer(true) },
      { id: 'settings', label: 'Quick Settings', desc: 'Display & audio', icon: Settings, action: onOpenQuickSettings },
      { id: 'power', label: 'Power Options', desc: 'Sleep, restart & off', icon: Power, action: () => setShowPowerMenu(true) },
    ],
    [
      onCreateWorld,
      onOpenAddon,
      onOpenExplore,
      onOpenExtensions,
      onOpenFeedback,
      onOpenForums,
      onOpenGlobalChat,
      onOpenLeaderboards,
      onOpenMarket,
      onOpenMashups,
      onOpenPassport,
      onOpenPets,
      onOpenPlugins,
      onOpenQuickSettings,
      onOpenServers,
      onOpenSoundEditor,
      onOpenSplitScreen,
      onOpenSurvive,
      onOpenWifiParty,
      onOpenWiki,
      onOpenWorlds,
    ]
  );

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[var(--cx-bg)] text-[var(--cx-text)] select-none transition-colors duration-200">
      {/* TOP CONSOLE HEADER: User avatar(s) left, centered CubioX, status right */}
      <header className="relative z-20 shrink-0 h-14 sm:h-16 lg:h-[74px] px-3 sm:px-6 lg:px-10 pt-[env(safe-area-inset-top)] border-b border-[var(--cx-border-soft)] bg-[var(--cx-header)] flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {consoleProfiles.map((prof) => {
            const isActive = prof.profileId === myProfileId;
            return (
              <button
                key={prof.profileId}
                type="button"
                onClick={() => handleSwitchProfile(prof)}
                title={isActive ? `${prof.username} (Active — tap for options)` : `Switch to ${prof.username}`}
                className={`relative w-9 h-9 sm:w-11 sm:h-11 lg:w-12 lg:h-12 rounded-full flex items-center justify-center shrink-0 transition-transform duration-150 cursor-pointer active:scale-95 ${
                  isActive
                    ? 'ring-[2.5px] ring-[var(--cx-accent)] ring-offset-2 ring-offset-[var(--cx-header)]'
                    : 'ring-1 ring-[var(--cx-border-soft)] opacity-85 hover:opacity-100 hover:ring-[var(--cx-accent)]'
                }`}
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full overflow-hidden bg-[var(--cx-surface)] flex items-center justify-center">
                  <AvatarRenderer avatar={isActive ? avatar : prof.avatar} size={26} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Center Console Wordmark between Profile & Time */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2.5">
          <CubioXIcon size={24} className="shrink-0 w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
          <span className="font-display font-extrabold text-base sm:text-xl lg:text-2xl tracking-tight text-[var(--cx-text)]">
            Cubio<span className="text-[var(--cx-accent)]">X</span>
          </span>
        </div>

        {/* Minimal Right Status Readout */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 text-[var(--cx-text)]">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowControllers(true);
            }}
            title={
              controllerConnected
                ? 'Controller connected — tap to test or remap'
                : 'Controllers & button remapping'
            }
            aria-label="Controllers and button remapping"
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--cx-surface)] hover:bg-[var(--cx-surface-hover)] border border-[var(--cx-border-soft)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Gamepad2
              className={`w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2] ${
                controllerConnected ? 'text-emerald-400' : 'text-[var(--cx-accent)]'
              }`}
            />
            {controllerConnected && (
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[var(--cx-header)]" />
            )}
          </button>
          <span className="hidden min-[380px]:inline font-display font-semibold tabular-nums text-xs sm:text-base lg:text-lg tracking-tight">
            {activeClock}
          </span>
          <span
            className="inline-flex items-center"
            title={isOnline ? 'Online' : 'Offline'}
          >
            {isOnline ? (
              <Wifi className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2] text-[var(--cx-accent)]" />
            ) : (
              <WifiOff className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2] text-rose-500" />
            )}
          </span>
        </div>
      </header>

      {/* Active Profile Popover Menu */}
      {showProfileMenu && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setShowProfileMenu(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-16 sm:top-20 left-3 sm:left-8 w-[min(92vw,18rem)] rounded-3xl bg-[var(--cx-surface)] border border-[var(--cx-border-soft)] shadow-2xl p-4 space-y-3 text-[var(--cx-text)]"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-[var(--cx-border-soft)]">
              <div className="w-12 h-12 rounded-2xl bg-[var(--cx-bg)] flex items-center justify-center shrink-0">
                <AvatarRenderer avatar={avatar} size={34} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-base truncate">
                  {avatar.name || 'Player'}
                </div>
                <div className="text-xs text-[var(--cx-muted)]">
                  Active console profile
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowProfileMenu(false);
                  setShowCustomizer(true);
                }}
                className="w-full min-h-[48px] px-3.5 rounded-2xl hover:bg-[var(--cx-accent-soft)] flex items-center gap-3 text-sm font-semibold cursor-pointer transition-colors"
              >
                <Palette className="w-4 h-4 text-[var(--cx-accent)]" />
                <span>Customize Avatar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowProfileMenu(false);
                  onOpenPassport();
                }}
                className="w-full min-h-[48px] px-3.5 rounded-2xl hover:bg-[var(--cx-accent-soft)] flex items-center gap-3 text-sm font-semibold cursor-pointer transition-colors"
              >
                <IdCard className="w-4 h-4 text-[var(--cx-accent)]" />
                <span>Open Passport</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowProfileMenu(false);
                  onOpenAddAccountModal();
                }}
                className="w-full min-h-[48px] px-3.5 rounded-2xl hover:bg-[var(--cx-accent-soft)] flex items-center gap-3 text-sm font-semibold cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[var(--cx-accent)]" />
                <span>Add 2nd Profile</span>
              </button>
              {consoleProfiles.filter((p) => p.profileId !== myProfileId).length > 0 && (
                <div className="pt-2 mt-1 border-t border-[var(--cx-border-soft)] space-y-1">
                  <div className="px-3 text-[11px] font-semibold text-[var(--cx-muted)]">
                    Other Profiles on Console
                  </div>
                  {consoleProfiles
                    .filter((p) => p.profileId !== myProfileId)
                    .map((other) => (
                      <div
                        key={other.profileId}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--cx-accent-soft)]"
                      >
                        <button
                          type="button"
                          onClick={() => handleSwitchProfile(other)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <AvatarRenderer avatar={other.avatar} size={22} />
                          <span className="text-xs font-semibold truncate">{other.username}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveProfileFromConsole(other.profileId)}
                          title={`Remove ${other.username}`}
                          className="w-7 h-7 rounded-lg hover:bg-rose-500/15 text-[var(--cx-muted)] hover:text-rose-500 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => handleRemoveProfileFromConsole(myProfileId)}
                className="w-full min-h-[48px] px-3.5 rounded-2xl hover:bg-rose-500/10 text-rose-500 flex items-center gap-3 text-sm font-semibold cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Profile</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CENTER STAGE: Responsive Switch-Style Square App Row + Circular Icon Row */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-center">
        {/* Horizontal Scrollable Tile Row */}
        <div
          ref={carouselRef}
          onWheel={handleCarouselWheel}
          className="w-full overflow-x-auto overflow-y-visible cx-no-scrollbar scroll-smooth pt-9 sm:pt-12 pb-3 sm:pb-5 px-4 sm:px-10 lg:px-14 flex items-center gap-2.5 sm:gap-3.5 lg:gap-4"
        >
          {tiles.map((tile, idx) => {
            const isFocused = focusZone === 'carousel' && idx === safeFocusedIndex;
            return (
              <div key={tile.id} className="relative shrink-0 group">
                {/* Floating title directly above focused tile */}
                {isFocused && (
                  <div className="pointer-events-none absolute -top-8 sm:-top-10 left-0 right-0 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap z-20">
                    <span className="w-2.5 h-4 rounded-[3px] bg-[var(--cx-accent)] shrink-0 inline-block" />
                    <span className="font-display font-bold text-base sm:text-xl lg:text-2xl tracking-tight text-[var(--cx-accent)] truncate">
                      {tile.title}
                    </span>
                  </div>
                )}

                <button
                  ref={(el) => {
                    tileRefs.current[idx] = el;
                  }}
                  type="button"
                  onMouseEnter={() => {
                    setFocusZone('carousel');
                    setFocusedIndex(idx);
                  }}
                  onFocus={() => {
                    setFocusZone('carousel');
                    setFocusedIndex(idx);
                  }}
                  onClick={() => {
                    setFocusZone('carousel');
                    setFocusedIndex(idx);
                    tile.onLaunch();
                  }}
                  className={`w-[clamp(124px,min(42vw,31dvh),272px)] h-[clamp(124px,min(42vw,31dvh),272px)] rounded-lg overflow-hidden cursor-pointer relative transition-all duration-150 focus:outline-none ${
                    isFocused
                      ? 'ring-[4px] ring-[var(--cx-accent)] ring-offset-[3px] ring-offset-[var(--cx-bg)] scale-[1.03] z-10'
                      : 'ring-1 ring-[var(--cx-border-soft)] hover:ring-[var(--cx-accent)] hover:scale-[1.01]'
                  }`}
                  aria-label={tile.title}
                >
                  {tile.icon}
                </button>

                {/* Delete button for user-added custom tiles */}
                {tile.kind === 'custom' && tile.customApp && isFocused && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.playErase();
                      removeCustomApp(tile.customApp!.id, myProfileId);
                      setFocusedIndex((prev) => Math.max(0, prev - 1));
                    }}
                    title={`Remove ${tile.title}`}
                    className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] border border-white/30 shadow-lg flex items-center justify-center hover:bg-rose-600 hover:text-white cursor-pointer transition-colors z-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* CENTERED SWITCH CIRCULAR SYSTEM ICON ROW (4x2 on narrow phones, single row on tablet/Pi/desktop) */}
        <div className="mt-3 sm:mt-6 lg:mt-8 px-3 sm:px-6 mx-auto max-w-[330px] sm:max-w-none flex items-center justify-center gap-2.5 sm:gap-3.5 lg:gap-4 flex-wrap">
          {[
            {
              id: 'chat',
              label: 'Global Chat',
              icon: <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                onOpenGlobalChat();
              },
              badgeDot: unreadChatCount > 0,
            },
            {
              id: 'create',
              label: 'Quick Create Map',
              icon: <Pencil className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                onStartEditor(null);
              },
            },
            {
              id: 'mymaps',
              label: 'My Maps',
              icon: <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                setShowMyMaps(true);
              },
            },
            {
              id: 'controllers',
              label: 'Controllers & Remap',
              icon: (
                <Gamepad2
                  className={`w-5 h-5 sm:w-6 sm:h-6 ${
                    controllerConnected ? 'text-emerald-400' : 'text-[var(--cx-accent)]'
                  }`}
                />
              ),
              onClick: () => {
                sounds.playClick();
                setShowControllers(true);
              },
              badgeDot: controllerConnected,
            },
            {
              id: 'keyboard',
              label: 'Keyboard',
              icon: <Keyboard className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                onToggleKeyboard?.();
              },
            },
            {
              id: 'allapps',
              label: 'All Apps',
              icon: <Grid className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                setShowAllApps(true);
              },
            },
            {
              id: 'settings',
              label: 'Quick Settings',
              icon: <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                onOpenQuickSettings();
              },
            },
            {
              id: 'power',
              label: 'Power Options',
              icon: <Power className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--cx-accent)]" />,
              onClick: () => {
                sounds.playClick();
                setShowPowerMenu(true);
              },
            },
          ].map((btn, i) => {
            const focused = focusZone === 'actions' && actionIndex === i;
            return (
              <button
                key={btn.id}
                type="button"
                title={btn.label}
                aria-label={btn.label}
                onMouseEnter={() => {
                  setFocusZone('actions');
                  setActionIndex(i);
                }}
                onMouseDown={btn.id === 'keyboard' ? (e) => e.preventDefault() : undefined}
                onClick={btn.onClick}
                className={`relative w-11 h-11 min-[420px]:w-12 min-[420px]:h-12 sm:w-14 sm:h-14 lg:w-[62px] lg:h-[62px] rounded-full bg-[var(--cx-surface)] hover:bg-[var(--cx-surface-hover)] flex items-center justify-center cursor-pointer transition-all active:scale-95 ${
                  focused
                    ? 'ring-[3.5px] ring-[var(--cx-accent)] ring-offset-[3px] ring-offset-[var(--cx-bg)] scale-105'
                    : 'ring-1 ring-[var(--cx-border-soft)]'
                }`}
              >
                {btn.icon}
                {btn.badgeDot && (
                  <span className="absolute -top-0.5 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[var(--cx-bg)]" />
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* SWITCH-STYLE BOTTOM HAIRLINE CONSOLE BAR */}
      <footer className="relative z-20 shrink-0 h-11 sm:h-13 lg:h-14 mx-3 sm:mx-6 lg:mx-9 mb-[env(safe-area-inset-bottom)] border-t border-[var(--cx-border-soft)] flex items-center justify-between text-xs sm:text-sm font-display">
        <div className="flex items-center gap-2">
          <CubioXIcon size={22} className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="font-bold tracking-wide text-[var(--cx-text)]">
            CubioX OS
          </span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowAllApps(true);
            }}
            className="flex items-center gap-1.5 sm:gap-2 hover:text-[var(--cx-accent)] cursor-pointer transition-colors"
          >
            <span className="w-5 h-5 rounded-full bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] font-bold text-xs flex items-center justify-center leading-none">
              +
            </span>
            <span className="font-semibold">Options</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              activeTile?.onLaunch();
            }}
            className="flex items-center gap-1.5 sm:gap-2 hover:text-[var(--cx-accent)] cursor-pointer transition-colors"
          >
            <span className="w-5 h-5 rounded-full bg-[var(--cx-accent)] text-[var(--cx-accent-fg)] font-bold text-[11px] flex items-center justify-center leading-none">
              A
            </span>
            <span className="font-semibold">Start</span>
          </button>
        </div>
      </footer>

      {/* =====================================================================
          FULL-SCREEN PAPERWHITE APP
         ===================================================================== */}
      {campaignModal === 'paperwhite' && (
        <PaperWhiteAppView
          onBack={() => setCampaignModal(null)}
          onPlayMap={(lvl) => {
            setCampaignModal(null);
            onPlayMap(lvl);
          }}
        />
      )}

      {/* =====================================================================
          CAMPAIGN LAUNCH MODALS (Retro, New World, Cubio & Zubio)
         ===================================================================== */}
      {campaignModal && campaignModal !== 'paperwhite' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => {
            setCampaignModal(null);
            if (forceRetroOpen) onExitRetroRoute?.();
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-display font-bold text-xl">
                  {campaignModal === 'retro' && 'Retro'}
                  {campaignModal === 'newworld' && 'New World'}
                  {campaignModal === 'cubio-zubio' && 'Cubio & Zubio'}
                </h2>
                <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3] mt-0.5">
                  {campaignModal === 'retro' &&
                    `${retroCleared} / ${RETRO_TOTAL_LEVELS} stages cleared`}
                  {campaignModal === 'newworld' &&
                    `${nwCleared} / ${NEWWORLD_TOTAL_LEVELS} levels cleared`}
                  {campaignModal === 'cubio-zubio' &&
                    'Launch the official Cubio hub or Zubio twin adventure'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setCampaignModal(null);
                  if (forceRetroOpen) onExitRetroRoute?.();
                }}
                className="w-11 h-11 rounded-2xl bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {campaignModal === 'cubio-zubio' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCampaignModal(null);
                      onOpenCubioProfile();
                    }}
                    className="p-6 rounded-3xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white text-left flex flex-col justify-between min-h-[180px] cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <Sparkles className="w-10 h-10" />
                    <div>
                      <div className="font-display font-bold text-2xl">Cubio Hub</div>
                      <div className="text-sm text-white/85 mt-1">
                        Official featured maps, worlds & records
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCampaignModal(null);
                      onOpenZubio();
                    }}
                    className="p-6 rounded-3xl bg-[#7C3AED] hover:bg-[#8B5CF6] text-white text-left flex flex-col justify-between min-h-[180px] cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <Users className="w-10 h-10" />
                    <div>
                      <div className="font-display font-bold text-2xl">Zubio World</div>
                      <div className="text-sm text-white/85 mt-1">
                        Solo & twin co-op path · {zubioCleared}/{ZUBIO_TOTAL_STAGES} cleared
                      </div>
                    </div>
                  </button>
                </div>
              )}

              {campaignModal === 'retro' && (
                <div className="space-y-4">
                  {RETRO_WORLDS.map((w) => {
                    const worldLevels = retroLevels.slice((w.world - 1) * 5, w.world * 5);
                    return (
                      <div key={w.world}>
                        <div className="text-xs font-display font-bold text-[#5F5F69] dark:text-[#9A9AA3] mb-2">
                          World {w.world} · {w.title}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          {worldLevels.map((lvl, i) => {
                            const num = (w.world - 1) * 5 + i + 1;
                            const cleared = Boolean(retroProgress.clearedLevels[num]);
                            return (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  setCampaignModal(null);
                                  onPlayMap(lvl);
                                }}
                                className={`min-h-[60px] p-3 rounded-2xl border text-left cursor-pointer transition-all active:scale-95 ${
                                  cleared
                                    ? 'bg-[#FF6B00]/15 border-[#FF6B00]/50'
                                    : 'bg-white dark:bg-[#222228] border-black/8 dark:border-white/8 hover:border-[#FF6B00]'
                                }`}
                              >
                                <div className="font-mono font-bold text-sm tabular-nums">
                                  {getRetroStageCode(num)}
                                </div>
                                <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3] truncate mt-0.5">
                                  {lvl.title}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {campaignModal === 'newworld' && (
                <div className="space-y-4">
                  {NEWWORLD_CHAPTERS.map((chap, cIdx) => {
                    const chapLevels = newWorldLevels.slice(cIdx * 10, (cIdx + 1) * 10);
                    return (
                      <div key={chap.chapter}>
                        <div className="text-xs font-display font-bold text-[#5F5F69] dark:text-[#9A9AA3] mb-2">
                          Chapter {chap.chapter} · {chap.title}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          {chapLevels.map((lvl, i) => {
                            const num = cIdx * 10 + i + 1;
                            const cleared = Boolean(nwProgress.clearedLevels[num]);
                            return (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  setCampaignModal(null);
                                  onPlayMap(lvl);
                                }}
                                className={`min-h-[58px] p-3 rounded-2xl border text-left cursor-pointer transition-all active:scale-95 ${
                                  cleared
                                    ? 'bg-[#FF6B00]/15 border-[#FF6B00]/50'
                                    : 'bg-white dark:bg-[#222228] border-black/8 dark:border-white/8 hover:border-[#FF6B00]'
                                }`}
                              >
                                <div className="font-mono font-bold text-sm tabular-nums">{num}</div>
                                <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3] truncate mt-0.5">
                                  {lvl.title}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          + ADD CUSTOM APP / URL MODAL
         ===================================================================== */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleSaveCustomApp}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[84vh] overflow-y-auto rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] border border-black/10 dark:border-white/10 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl">Add App or Link</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/8 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/5 dark:bg-white/6">
              <button
                type="button"
                onClick={() => setNewAppMode('url')}
                className={`min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  newAppMode === 'url'
                    ? 'bg-[#FF6B00] text-white shadow'
                    : 'text-[#5F5F69] dark:text-[#9A9AA3]'
                }`}
              >
                Web URL / Game
              </button>
              <button
                type="button"
                onClick={() => setNewAppMode('app')}
                className={`min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  newAppMode === 'app'
                    ? 'bg-[#FF6B00] text-white shadow'
                    : 'text-[#5F5F69] dark:text-[#9A9AA3]'
                }`}
              >
                Cubio Mode
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-1.5">
                Display Title
              </label>
              <input
                type="text"
                value={newAppTitle}
                onChange={(e) => setNewAppTitle(e.target.value)}
                placeholder="Example: Retro Bowl or Survival"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
              />
            </div>

            {newAppMode === 'url' ? (
              <div>
                <label className="block text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-1.5">
                  URL
                </label>
                <input
                  type="url"
                  value={newAppUrl}
                  onChange={(e) => setNewAppUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-1.5">
                  Choose Mode
                </label>
                <select
                  value={newAppTargetKey}
                  onChange={(e) => {
                    const key = e.target.value as BuiltInShortcutKey;
                    setNewAppTargetKey(key);
                    const found = BUILTIN_SHORTCUTS.find((s) => s.key === key);
                    if (found && !newAppTitle.trim()) {
                      setNewAppTitle(found.label);
                    }
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                >
                  {BUILTIN_SHORTCUTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-1.5">
                Tile Color
              </label>
              <div className="flex flex-wrap gap-2">
                {CUSTOM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewAppColor(c)}
                    className={`w-9 h-9 rounded-full cursor-pointer transition-transform ${
                      newAppColor === c
                        ? 'scale-110 ring-2 ring-[#FF6B00] ring-offset-2 ring-offset-[#F4F4F6] dark:ring-offset-[#18181C]'
                        : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] mb-1.5">
                Icon
              </label>
              <div className="grid grid-cols-5 gap-2">
                {CUSTOM_ICONS.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setNewAppIcon(key)}
                    className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 border cursor-pointer transition-colors ${
                      newAppIcon === key
                        ? 'bg-[#FF6B00]/15 border-[#FF6B00] text-[#FF6B00]'
                        : 'bg-white dark:bg-[#222228] border-black/8 dark:border-white/8'
                    }`}
                    title={label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>

            {addError && <p className="text-xs font-semibold text-rose-500">{addError}</p>}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex-1 min-h-[48px] rounded-2xl bg-black/5 dark:bg-white/8 font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-2xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white font-display font-bold text-sm cursor-pointer shadow-lg"
              >
                Add to Row
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          ALL APPS DRAWER (Preserves every single existing Cubio app/route)
         ===================================================================== */}
      {showAllApps && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setShowAllApps(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[82vh] flex flex-col rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-display font-bold text-xl">All Apps</h2>
                <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
                  Every Cubio mode, creator tool, and community feature
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllApps(false)}
                className="w-11 h-11 rounded-2xl bg-black/5 dark:bg-white/8 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {allAppsCatalog.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setShowAllApps(false);
                      item.action();
                    }}
                    className="min-h-[88px] p-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 hover:border-[#FF6B00] text-left flex flex-col justify-between cursor-pointer transition-all active:scale-95"
                  >
                    <Icon className="w-5 h-5 text-[#FF6B00]" />
                    <div className="mt-2">
                      <div className="font-display font-semibold text-sm truncate">{item.label}</div>
                      <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3] truncate">
                        {item.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MY MAPS DRAWER
         ===================================================================== */}
      {showMyMaps && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setShowMyMaps(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-display font-bold text-xl">My Maps</h2>
                <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
                  {userMaps.length} saved level{userMaps.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowMyMaps(false);
                    onStartEditor(null);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMyMaps(false)}
                  className="w-11 h-11 rounded-2xl bg-black/5 dark:bg-white/8 flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {loadingMaps ? (
                <div className="py-10 text-center text-sm text-[#5F5F69] dark:text-[#9A9AA3]">
                  Loading your maps...
                </div>
              ) : userMaps.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <FileText className="w-10 h-10 mx-auto text-[#FF6B00]/70" />
                  <div className="font-display font-semibold">No maps yet</div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setShowMyMaps(false);
                      onStartEditor(null);
                    }}
                    className="min-h-[48px] px-5 rounded-2xl bg-[#FF6B00] text-white font-display font-bold text-sm cursor-pointer inline-flex items-center gap-2"
                  >
                    <Pencil className="w-4 h-4" />
                    <span>Create your first map</span>
                  </button>
                </div>
              ) : (
                userMaps.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm truncate">
                        {m.title || 'Untitled Map'}
                      </div>
                      <div className="text-xs text-[#5F5F69] dark:text-[#9A9AA3] truncate">
                        {m.theme || 'Classic'} · {m.difficulty || 'Normal'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowMyMaps(false);
                          onPlayMap(m);
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-[#FF6B00] hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowMyMaps(false);
                          onStartEditor(m);
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#FF6B00]/15 hover:bg-[#FF6B00] text-[#FF6B00] hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Existing Avatar Customizer */}
      {showCustomizer && (
        <AvatarCustomizer
          avatar={avatar}
          onChange={onUpdateAvatar}
          onClose={() => setShowCustomizer(false)}
        />
      )}

      {/* Real Controller Tester & Remapping Modal */}
      <CubioXControllerModal
        open={showControllers}
        onClose={() => setShowControllers(false)}
      />

      {/* Real Power Options Modal */}
      <CubioXPowerModal
        open={showPowerMenu}
        onClose={() => setShowPowerMenu(false)}
        onSleep={() => onSleep?.()}
      />
    </div>
  );
};
