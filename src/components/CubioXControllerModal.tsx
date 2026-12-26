import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Gamepad2,
  SlidersHorizontal,
  Vibrate,
  X,
} from 'lucide-react';
import { ControlsRemapPanel } from './ControlsRemapPanel';
import {
  formatGamepadButton,
  useControlBindings,
} from '../services/controlsService';
import { useConsoleMode } from '../services/gamepadService';
import { sounds } from '../services/sound';

interface CubioXControllerModalProps {
  open: boolean;
  onClose: () => void;
}

interface LiveGamepadInfo {
  index: number;
  id: string;
  mapping: string;
  buttonCount: number;
  axesCount: number;
  canRumble: boolean;
  buttons: Array<{ pressed: boolean; value: number }>;
  axes: number[];
}

function snapshotGamepads(): LiveGamepadInfo[] {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const list: LiveGamepadInfo[] = [];
    if (!pads) return list;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (!p || !p.connected) continue;
      const actuator = (
        p as Gamepad & {
          vibrationActuator?: { playEffect?: (...args: unknown[]) => Promise<unknown> };
        }
      ).vibrationActuator;
      list.push({
        index: p.index,
        id: (p.id || `Controller ${p.index + 1}`).trim(),
        mapping: p.mapping || 'standard',
        buttonCount: p.buttons.length,
        axesCount: p.axes.length,
        canRumble: Boolean(actuator && typeof actuator.playEffect === 'function'),
        buttons: p.buttons.map((b) => ({
          pressed: Boolean(b?.pressed),
          value: Number(b?.value ?? 0),
        })),
        axes: Array.from(p.axes, (a) => Number(a ?? 0)),
      });
    }
    return list;
  } catch {
    return [];
  }
}

const StickGauge: React.FC<{
  label: string;
  x: number;
  y: number;
  deadzone: number;
  pressed?: boolean;
}> = ({ label, x, y, deadzone, pressed }) => {
  const clampedX = Math.max(-1, Math.min(1, x));
  const clampedY = Math.max(-1, Math.min(1, y));
  const activeMag = Math.hypot(clampedX, clampedY);
  const outsideDeadzone = activeMag >= deadzone;

  return (
    <div className="flex flex-col items-center gap-2 p-3.5 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8">
      <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#5F5F69] dark:text-[#9A9AA3]">
        {label}
      </div>
      <div className="relative w-24 h-24 rounded-full bg-black/5 dark:bg-black/35 border border-black/10 dark:border-white/15 flex items-center justify-center">
        {/* Crosshair */}
        <div className="absolute inset-x-0 top-1/2 h-px bg-black/10 dark:bg-white/10" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-black/10 dark:bg-white/10" />
        {/* Deadzone ring */}
        <div
          className="absolute rounded-full border border-dashed border-[#FF6B00]/60 pointer-events-none"
          style={{
            width: `${deadzone * 100}%`,
            height: `${deadzone * 100}%`,
          }}
        />
        {/* Live stick dot */}
        <div
          className={`w-4 h-4 rounded-full shadow-md transition-colors ${
            pressed
              ? 'bg-emerald-500 scale-125'
              : outsideDeadzone
              ? 'bg-[#FF6B00]'
              : 'bg-[#5F5F69] dark:bg-white/70'
          }`}
          style={{
            transform: `translate(${clampedX * 36}px, ${clampedY * 36}px)`,
          }}
        />
      </div>
      <div className="text-[11px] font-mono tabular-nums text-[#5F5F69] dark:text-[#9A9AA3]">
        X {clampedX.toFixed(2)} · Y {clampedY.toFixed(2)}
      </div>
    </div>
  );
};

export const CubioXControllerModal: React.FC<CubioXControllerModalProps> = ({
  open,
  onClose,
}) => {
  const [tab, setTab] = useState<'live' | 'remap'>('remap');
  const [pads, setPads] = useState<LiveGamepadInfo[]>([]);
  const [selectedPadIndex, setSelectedPadIndex] = useState<number>(0);
  const [rumbleStatus, setRumbleStatus] = useState<string>('');
  const consoleConnected = useConsoleMode();
  const bindings = useControlBindings();
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!open) return;

    const tick = () => {
      const next = snapshotGamepads();
      setPads(next);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const onChange = () => {
      setPads(snapshotGamepads());
    };

    window.addEventListener('gamepadconnected', onChange);
    window.addEventListener('gamepaddisconnected', onChange);
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafRef.current);
      window.removeEventListener('gamepadconnected', onChange);
      window.removeEventListener('gamepaddisconnected', onChange);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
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

  const activePad =
    pads.find((p) => p.index === selectedPadIndex) || pads[0] || null;

  const triggerRumble = async (padIndex: number) => {
    sounds.playClick();
    try {
      const rawPads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = rawPads?.[padIndex] as
        | (Gamepad & {
            vibrationActuator?: {
              playEffect?: (
                type: string,
                params: {
                  startDelay: number;
                  duration: number;
                  weakMagnitude: number;
                  strongMagnitude: number;
                }
              ) => Promise<unknown>;
            };
          })
        | null;
      if (!pad?.vibrationActuator?.playEffect) {
        setRumbleStatus('Rumble not supported by this controller/browser.');
        return;
      }
      setRumbleStatus('Testing rumble...');
      await pad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 380,
        weakMagnitude: 0.7,
        strongMagnitude: 0.9,
      });
      setRumbleStatus('Rumble pulse sent!');
      window.setTimeout(() => setRumbleStatus(''), 1800);
    } catch {
      setRumbleStatus('Could not trigger vibration.');
      window.setTimeout(() => setRumbleStatus(''), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-3xl bg-[#F4F4F6] dark:bg-[#18181C] text-[#111113] dark:text-[#F4F4F6] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FF6B00]/15 text-[#FF6B00] flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-lg sm:text-xl truncate">
                  Controllers & Remap
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                    consoleConnected || pads.length > 0
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                      : 'bg-black/8 dark:bg-white/10 text-[#5F5F69] dark:text-[#9A9AA3]'
                  }`}
                >
                  {pads.length > 0
                    ? `${pads.length} Connected`
                    : consoleConnected
                    ? 'Active'
                    : 'Waiting'}
                </span>
              </div>
              <p className="text-xs text-[#5F5F69] dark:text-[#9A9AA3] truncate">
                {activePad
                  ? activePad.id
                  : 'Connect USB/Bluetooth gamepad and press any button'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 rounded-xl bg-black/6 dark:bg-white/8">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setTab('remap');
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'remap'
                    ? 'bg-[#FF6B00] text-white shadow'
                    : 'text-[#5F5F69] dark:text-[#9A9AA3]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Remap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setTab('live');
                }}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'live'
                    ? 'bg-[#FF6B00] text-white shadow'
                    : 'text-[#5F5F69] dark:text-[#9A9AA3]'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Live Tester</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-black/6 dark:bg-white/8 hover:bg-black/12 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
              aria-label="Close controllers"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {tab === 'remap' ? (
            <ControlsRemapPanel variant="shell" />
          ) : (
            <>
              {pads.length === 0 ? (
                <div className="py-12 px-6 rounded-3xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 text-center space-y-3">
                  <Gamepad2 className="w-12 h-12 mx-auto text-[#FF6B00]/80" />
                  <div className="font-display font-bold text-lg">
                    No Controller Detected
                  </div>
                  <p className="text-xs sm:text-sm text-[#5F5F69] dark:text-[#9A9AA3] max-w-md mx-auto">
                    Pair a Switch Pro, Xbox, PlayStation, or USB controller, then
                    press any button on it to wake the browser Gamepad API and see
                    live inputs here.
                  </p>
                </div>
              ) : (
                <>
                  {/* Connected Gamepad Selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    {pads.map((p) => {
                      const isSel = activePad?.index === p.index;
                      return (
                        <button
                          key={p.index}
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setSelectedPadIndex(p.index);
                          }}
                          className={`min-h-[42px] px-3.5 rounded-2xl border text-xs font-display font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-[#FF6B00] border-[#FF6B00] text-white'
                              : 'bg-white dark:bg-[#222228] border-black/10 dark:border-white/10 hover:border-[#FF6B00]'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-emerald-300" />
                          <span className="truncate max-w-[200px]">
                            P{p.index + 1}: {p.id}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activePad && (
                    <div className="space-y-4">
                      {/* Device Metadata + Rumble Test */}
                      <div className="p-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-sm font-display font-bold truncate">
                            {activePad.id}
                          </div>
                          <div className="text-xs text-[#5F5F69] dark:text-[#9A9AA3] font-mono">
                            Slot #{activePad.index + 1} · {activePad.buttonCount}{' '}
                            buttons · {activePad.axesCount} axes · Mapping:{' '}
                            {activePad.mapping}
                          </div>
                          {rumbleStatus && (
                            <div className="text-xs font-semibold text-[#FF6B00] pt-1">
                              {rumbleStatus}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void triggerRumble(activePad.index)}
                          className="min-h-[42px] px-4 rounded-xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white text-xs font-display font-bold flex items-center gap-2 cursor-pointer shrink-0"
                        >
                          <Vibrate className="w-4 h-4" />
                          <span>Test Rumble</span>
                        </button>
                      </div>

                      {/* Sticks & Triggers */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <StickGauge
                          label="Left Stick"
                          x={activePad.axes[0] ?? 0}
                          y={activePad.axes[1] ?? 0}
                          deadzone={bindings.stickDeadzone}
                          pressed={Boolean(activePad.buttons[10]?.pressed)}
                        />
                        <StickGauge
                          label="Right Stick"
                          x={activePad.axes[2] ?? 0}
                          y={activePad.axes[3] ?? 0}
                          deadzone={bindings.stickDeadzone}
                          pressed={Boolean(activePad.buttons[11]?.pressed)}
                        />
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 flex flex-col justify-center gap-4">
                          {[
                            { label: 'L2 / LT (Btn 6)', val: activePad.buttons[6]?.value ?? 0 },
                            { label: 'R2 / RT (Btn 7)', val: activePad.buttons[7]?.value ?? 0 },
                          ].map((trig) => (
                            <div key={trig.label} className="space-y-1.5">
                              <div className="flex justify-between text-xs font-semibold">
                                <span>{trig.label}</span>
                                <span className="font-mono tabular-nums">
                                  {Math.round(trig.val * 100)}%
                                </span>
                              </div>
                              <div className="w-full h-3 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-[#FF6B00] transition-all duration-75"
                                  style={{ width: `${Math.min(100, Math.round(trig.val * 100))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                          <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3]">
                            Deadzone ring:{' '}
                            <span className="font-mono font-bold">
                              {Math.round(bindings.stickDeadzone * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Live Button Grid */}
                      <div className="p-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/8 dark:border-white/8 space-y-3">
                        <div className="text-xs font-display font-bold uppercase tracking-wider text-[#5F5F69] dark:text-[#9A9AA3]">
                          Live Button Monitor
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {activePad.buttons.map((b, i) => (
                            <div
                              key={i}
                              className={`p-2 rounded-xl border text-center transition-all ${
                                b.pressed || b.value > 0.2
                                  ? 'bg-[#FF6B00] border-[#FF6B00] text-white scale-[1.03] shadow-sm'
                                  : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/8 dark:border-white/8'
                              }`}
                            >
                              <div className="text-[10px] font-mono opacity-75">
                                B{i}
                              </div>
                              <div className="text-[11px] font-bold truncate">
                                {formatGamepadButton(i)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
