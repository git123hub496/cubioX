import React, { useState } from 'react';
import { ExternalLink, Globe, Home, RotateCw } from 'lucide-react';
import { CubioXCustomApp } from '../services/cubioxOSService';

interface CubioXCustomAppViewProps {
  app: CubioXCustomApp;
  onExit: () => void;
}

export const CubioXCustomAppView: React.FC<CubioXCustomAppViewProps> = ({ app, onExit }) => {
  const [reloadKey, setReloadKey] = useState(0);
  const [showHint, setShowHint] = useState(false);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#111113] overflow-hidden">
      <div className="shrink-0 h-11 px-3 bg-[#18181C] border-b border-white/10 flex items-center justify-between gap-3 text-[#F4F4F6]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-[#FF6B00] text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            title="Return to CubioX Home"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <Globe className="w-4 h-4 text-[#FF6B00] shrink-0" />
          <span className="font-display font-semibold text-sm truncate">{app.title}</span>
          <span className="hidden sm:inline text-xs text-[#9A9AA3] truncate max-w-[260px]">
            {app.target}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setReloadKey((k) => k + 1);
              setShowHint(false);
            }}
            className="h-8 px-3 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            title="Reload app"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reload</span>
          </button>
          <a
            href={app.target}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF7E24] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            title="Open externally"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open Tab</span>
          </a>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 bg-white">
        <iframe
          key={reloadKey}
          src={app.target}
          title={app.title}
          onError={() => setShowHint(true)}
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-pointer-lock"
          allow="fullscreen; autoplay; gamepad; clipboard-read; clipboard-write"
          referrerPolicy="no-referrer"
        />
        {showHint && (
          <div className="absolute inset-0 bg-[#111113]/95 text-[#F4F4F6] flex flex-col items-center justify-center p-6 text-center gap-3">
            <Globe className="w-10 h-10 text-[#FF6B00]" />
            <h2 className="font-display font-bold text-lg">This site cannot be embedded</h2>
            <p className="text-sm text-[#9A9AA3] max-w-sm">
              Some websites block framing for security. You can open it directly in a new window.
            </p>
            <a
              href={app.target}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-5 rounded-2xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white font-display font-bold text-sm inline-flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open {app.title}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
