import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, CornerDownLeft, ArrowUp, X } from 'lucide-react';
import { readGamepadSnapshot, setConsoleKeyboardOpen } from '../services/gamepadService';
import { sounds } from '../services/sound';

interface ConsoleKeyboardOverlayProps {
  enabled: boolean;
  forceOpen?: boolean;
  hasDock?: boolean;
  onRequestClose?: () => void;
}

type EditableTarget = HTMLInputElement | HTMLTextAreaElement;

interface KeyDef {
  id: string;
  label: string;
  action: 'char' | 'shift' | 'symbols' | 'space' | 'backspace' | 'clear' | 'done';
  value?: string;
  flexClass?: string;
}

const EDITABLE_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'url',
  'email',
  'password',
  'number',
  'tel',
]);

const ROW_NUMBERS: string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '_'];
const ROW_ALPHA_1: string[] = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const ROW_ALPHA_2: string[] = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', "'"];
const ROW_ALPHA_3: string[] = ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '?'];

const ROW_SYM_1: string[] = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'];
const ROW_SYM_2: string[] = ['+', '=', '/', '\\', ':', ';', '"', '<', '>', '_'];
const ROW_SYM_3: string[] = ['[', ']', '{', '}', '~', '`', '|', ',', '.', '?'];

function isEditableTarget(node: EventTarget | null): node is EditableTarget {
  if (!(node instanceof HTMLElement)) return false;
  if (node.closest('[data-console-keyboard="true"]')) return false;
  if (node instanceof HTMLTextAreaElement) {
    return !node.disabled && !node.readOnly;
  }
  if (node instanceof HTMLInputElement) {
    if (node.disabled || node.readOnly) return false;
    const type = (node.getAttribute('type') || 'text').toLowerCase();
    return EDITABLE_INPUT_TYPES.has(type);
  }
  return false;
}

function getTargetLabel(el: EditableTarget | null): string {
  if (!el) return 'Tap any text box to type';
  const placeholder = el.getAttribute('placeholder')?.trim();
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  if (placeholder) return placeholder;
  if (el instanceof HTMLTextAreaElement) return 'Text Area';
  const type = (el.getAttribute('type') || 'text').toLowerCase();
  if (type === 'password') return 'Password';
  if (type === 'number') return 'Number';
  if (type === 'url') return 'URL';
  return 'Text Input';
}

function setNativeInputValue(el: EditableTarget, nextValue: string, nextCursor?: number) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  if (typeof nextCursor === 'number') {
    try {
      el.setSelectionRange(nextCursor, nextCursor);
    } catch {}
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export const ConsoleKeyboardOverlay: React.FC<ConsoleKeyboardOverlayProps> = ({
  enabled,
  forceOpen = false,
  hasDock = true,
  onRequestClose,
}) => {
  const [targetEl, setTargetEl] = useState<EditableTarget | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [isPassword, setIsPassword] = useState(false);
  const [targetLabel, setTargetLabel] = useState('Tap any text box to type');
  const [shiftActive, setShiftActive] = useState(false);
  const [symbolsActive, setSymbolsActive] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ row: number; col: number }>({ row: 1, col: 0 });

  const targetRef = useRef<EditableTarget | null>(null);
  const lastEditableRef = useRef<EditableTarget | null>(null);
  targetRef.current = targetEl;

  const isVisible = Boolean(forceOpen || (enabled && targetEl));

  const openForElement = useCallback((el: EditableTarget) => {
    lastEditableRef.current = el;
    setTargetEl(el);
    setPreviewText(el.value || '');
    setIsPassword(el instanceof HTMLInputElement && el.type.toLowerCase() === 'password');
    setTargetLabel(getTargetLabel(el));
    setCursorPos({ row: 1, col: 0 });
  }, []);

  // When manually opened from the dock, attach to the currently or last focused input
  useEffect(() => {
    if (!forceOpen) return;
    if (isEditableTarget(document.activeElement)) {
      openForElement(document.activeElement);
    } else if (lastEditableRef.current && document.body.contains(lastEditableRef.current)) {
      openForElement(lastEditableRef.current);
    } else {
      setTargetLabel('Tap any text box to type');
    }
  }, [forceOpen, openForElement]);

  const closeKeyboard = useCallback(() => {
    const el = targetRef.current;
    if (el && document.body.contains(el)) {
      try {
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {}
    }
    setTargetEl(null);
    setShiftActive(false);
    setSymbolsActive(false);
    onRequestClose?.();
  }, [onRequestClose]);

  useEffect(() => {
    setConsoleKeyboardOpen(isVisible);
    return () => {
      setConsoleKeyboardOpen(false);
    };
  }, [isVisible]);

  // Always track focused inputs so manual dock toggle works anywhere
  useEffect(() => {
    const handleActivate = (e: Event) => {
      const target = e.target;
      if (isEditableTarget(target)) {
        lastEditableRef.current = target;
        if (enabled || forceOpen) {
          openForElement(target);
        }
      }
    };

    document.addEventListener('click', handleActivate, true);
    document.addEventListener('focusin', handleActivate, true);
    return () => {
      document.removeEventListener('click', handleActivate, true);
      document.removeEventListener('focusin', handleActivate, true);
    };
  }, [enabled, forceOpen, openForElement]);

  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeKeyboard();
      }
    };
    const checkConnected = window.setInterval(() => {
      if (targetRef.current && !document.body.contains(targetRef.current)) {
        setTargetEl(null);
        setPreviewText('');
        setTargetLabel('Tap any text box to type');
      }
    }, 450);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(checkConnected);
    };
  }, [isVisible, closeKeyboard]);

  const rows: KeyDef[][] = useMemo(() => {
    const toCharKeys = (chars: string[], uppercase: boolean): KeyDef[] =>
      chars.map((ch) => {
        const out = uppercase ? ch.toUpperCase() : ch;
        return {
          id: `char-${out}`,
          label: out,
          action: 'char',
          value: out,
        };
      });

    const row1 = symbolsActive ? ROW_SYM_1 : ROW_ALPHA_1;
    const row2 = symbolsActive ? ROW_SYM_2 : ROW_ALPHA_2;
    const row3 = symbolsActive ? ROW_SYM_3 : ROW_ALPHA_3;

    return [
      toCharKeys(ROW_NUMBERS, false),
      toCharKeys(row1, !symbolsActive && shiftActive),
      toCharKeys(row2, !symbolsActive && shiftActive),
      toCharKeys(row3, !symbolsActive && shiftActive),
      [
        {
          id: 'act-shift',
          label: shiftActive ? 'SHIFT' : 'Shift',
          action: 'shift',
          flexClass: 'px-3.5',
        },
        {
          id: 'act-sym',
          label: symbolsActive ? 'ABC' : '123/#',
          action: 'symbols',
          flexClass: 'px-3.5',
        },
        {
          id: 'act-space',
          label: 'Space',
          action: 'space',
          flexClass: 'flex-1 min-w-[120px]',
        },
        {
          id: 'act-back',
          label: 'Del',
          action: 'backspace',
          flexClass: 'px-3.5',
        },
        {
          id: 'act-clear',
          label: 'Clear',
          action: 'clear',
          flexClass: 'px-3',
        },
        {
          id: 'act-done',
          label: 'Done',
          action: 'done',
          flexClass: 'px-4',
        },
      ],
    ];
  }, [shiftActive, symbolsActive]);

  const handleBackspace = useCallback(() => {
    const el = targetRef.current;
    if (!el || !document.body.contains(el)) return;
    const val = el.value || '';
    if (!val) return;
    let start = val.length;
    let end = val.length;
    try {
      if (typeof el.selectionStart === 'number') start = el.selectionStart;
      if (typeof el.selectionEnd === 'number') end = el.selectionEnd;
    } catch {}
    let next = val;
    let nextCursor = val.length;
    if (start !== end) {
      next = val.slice(0, start) + val.slice(end);
      nextCursor = start;
    } else if (start > 0) {
      next = val.slice(0, start - 1) + val.slice(start);
      nextCursor = start - 1;
    }
    setNativeInputValue(el, next, nextCursor);
    setPreviewText(el.value);
  }, []);

  const activateKey = useCallback(
    (key: KeyDef) => {
      sounds.playClick();
      if (key.action === 'done') {
        closeKeyboard();
        return;
      }
      if (key.action === 'shift') {
        setShiftActive((s) => !s);
        return;
      }
      if (key.action === 'symbols') {
        setSymbolsActive((s) => !s);
        return;
      }

      const el =
        (targetRef.current && document.body.contains(targetRef.current)
          ? targetRef.current
          : lastEditableRef.current && document.body.contains(lastEditableRef.current)
          ? lastEditableRef.current
          : null);
      if (!el) return;
      if (targetRef.current !== el) {
        setTargetEl(el);
      }

      if (key.action === 'clear') {
        setNativeInputValue(el, '', 0);
        setPreviewText(el.value);
        return;
      }
      if (key.action === 'backspace') {
        handleBackspace();
        return;
      }

      const charToInsert = key.action === 'space' ? ' ' : key.value || '';
      if (!charToInsert) return;

      const val = el.value || '';
      let start = val.length;
      let end = val.length;
      try {
        if (typeof el.selectionStart === 'number') start = el.selectionStart;
        if (typeof el.selectionEnd === 'number') end = el.selectionEnd;
      } catch {}

      const next = val.slice(0, start) + charToInsert + val.slice(end);
      setNativeInputValue(el, next, start + charToInsert.length);
      setPreviewText(el.value);
    },
    [closeKeyboard, handleBackspace]
  );

  // Gamepad navigation loop
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const cursorRef = useRef(cursorPos);
  cursorRef.current = cursorPos;
  const activateKeyRef = useRef(activateKey);
  activateKeyRef.current = activateKey;
  const handleBackspaceRef = useRef(handleBackspace);
  handleBackspaceRef.current = handleBackspace;
  const closeKeyboardRef = useRef(closeKeyboard);
  closeKeyboardRef.current = closeKeyboard;

  useEffect(() => {
    if (!isVisible) return;
    let rafId = 0;
    let armedA = false;
    let armedB = false;
    let armedX = false;
    let prevA = true;
    let prevB = true;
    let prevX = true;
    let activeDir: 'up' | 'down' | 'left' | 'right' | null = null;
    let dirHeldSince = 0;
    let lastRepeatAt = 0;

    const moveCursor = (dir: 'up' | 'down' | 'left' | 'right') => {
      const grid = rowsRef.current;
      const cur = cursorRef.current;
      const curRow = Math.max(0, Math.min(grid.length - 1, cur.row));
      const curCol = Math.max(0, Math.min(grid[curRow].length - 1, cur.col));
      let nextRow = curRow;
      let nextCol = curCol;

      if (dir === 'left') {
        nextCol = curCol > 0 ? curCol - 1 : grid[curRow].length - 1;
      } else if (dir === 'right') {
        nextCol = curCol < grid[curRow].length - 1 ? curCol + 1 : 0;
      } else if (dir === 'up') {
        nextRow = curRow > 0 ? curRow - 1 : grid.length - 1;
        const fromDen = Math.max(1, grid[curRow].length - 1);
        const toDen = Math.max(1, grid[nextRow].length - 1);
        nextCol = Math.min(
          grid[nextRow].length - 1,
          Math.max(0, Math.round((curCol / fromDen) * toDen))
        );
      } else if (dir === 'down') {
        nextRow = curRow < grid.length - 1 ? curRow + 1 : 0;
        const fromDen = Math.max(1, grid[curRow].length - 1);
        const toDen = Math.max(1, grid[nextRow].length - 1);
        nextCol = Math.min(
          grid[nextRow].length - 1,
          Math.max(0, Math.round((curCol / fromDen) * toDen))
        );
      }
      setCursorPos({ row: nextRow, col: nextCol });
    };

    const tick = (now: number) => {
      const snap = readGamepadSnapshot();
      if (!snap.connected) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      if (!snap.jumpA) armedA = true;
      if (!snap.backB) armedB = true;
      if (!snap.buttonX) armedX = true;

      let nextDir: 'up' | 'down' | 'left' | 'right' | null = null;
      if (snap.dpadUp) nextDir = 'up';
      else if (snap.dpadDown) nextDir = 'down';
      else if (snap.dpadLeft) nextDir = 'left';
      else if (snap.dpadRight) nextDir = 'right';
      else if (snap.moveY < -0.55) nextDir = 'up';
      else if (snap.moveY > 0.55) nextDir = 'down';
      else if (snap.moveX < -0.55) nextDir = 'left';
      else if (snap.moveX > 0.55) nextDir = 'right';

      if (nextDir) {
        if (nextDir !== activeDir) {
          activeDir = nextDir;
          dirHeldSince = now;
          lastRepeatAt = now;
          moveCursor(nextDir);
        } else if (now - dirHeldSince >= 310 && now - lastRepeatAt >= 105) {
          lastRepeatAt = now;
          moveCursor(nextDir);
        }
      } else {
        activeDir = null;
      }

      if (armedA && snap.jumpA && !prevA) {
        const grid = rowsRef.current;
        const r = Math.max(0, Math.min(grid.length - 1, cursorRef.current.row));
        const c = Math.max(0, Math.min(grid[r].length - 1, cursorRef.current.col));
        const key = grid[r][c];
        if (key) activateKeyRef.current(key);
      }
      if (armedX && snap.buttonX && !prevX) {
        sounds.playClick();
        handleBackspaceRef.current();
      }
      if (armedB && snap.backB && !prevB) {
        sounds.playClick();
        closeKeyboardRef.current();
        return;
      }

      prevA = snap.jumpA;
      prevB = snap.backB;
      prevX = snap.buttonX;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVisible]);

  if (!isVisible) return null;

  const maskedPreview = isPassword ? '*'.repeat(previewText.length) : previewText;

  return (
    <div
      data-console-keyboard="true"
      className={`fixed ${hasDock ? 'bottom-[62px]' : 'bottom-4'} left-1/2 -translate-x-1/2 z-[120] w-[min(97vw,760px)] rounded-3xl backdrop-blur-2xl bg-[#F4F4F6]/95 dark:bg-[#16161A]/95 border border-black/15 dark:border-white/15 shadow-2xl p-3 sm:p-4 text-[#111113] dark:text-[#F4F4F6] space-y-2 select-none`}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 h-10 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] px-3.5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#5F5F69] dark:text-[#9A9AA3] shrink-0 truncate max-w-[40%]">
            {targetLabel}
          </span>
          <span className="text-sm font-mono font-bold truncate">
            {targetEl ? maskedPreview || 'Empty' : '—'}
          </span>
        </div>
        <button
          type="button"
          onClick={closeKeyboard}
          className="w-10 h-10 rounded-xl bg-black/[0.06] dark:bg-white/[0.09] hover:bg-[#FF6B00] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          title="Close keyboard"
          aria-label="Close keyboard"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        {rows.map((rowKeys, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1.5">
            {rowKeys.map((key, cIdx) => {
              const selected = cursorPos.row === rIdx && cursorPos.col === cIdx;
              const isActionDone = key.action === 'done';
              const isShiftOn = key.action === 'shift' && shiftActive;
              const isSymOn = key.action === 'symbols' && symbolsActive;
              return (
                <button
                  key={key.id}
                  type="button"
                  onMouseEnter={() => setCursorPos({ row: rIdx, col: cIdx })}
                  onClick={() => activateKey(key)}
                  className={`h-11 sm:h-12 ${
                    key.flexClass || 'flex-1 min-w-0'
                  } rounded-xl border text-sm font-display font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95 ${
                    isActionDone
                      ? 'bg-[#FF6B00] hover:bg-[#FF7E24] border-[#FF6B00] text-white'
                      : isShiftOn || isSymOn
                      ? 'bg-[#FF6B00]/20 border-[#FF6B00] text-[#FF6B00]'
                      : selected
                      ? 'bg-black/[0.1] dark:bg-white/[0.18] border-[#FF6B00] text-[#111113] dark:text-white'
                      : 'bg-white dark:bg-[#24242B] hover:bg-black/[0.05] dark:hover:bg-[#2E2E36] border-black/10 dark:border-white/10'
                  }`}
                >
                  {key.action === 'shift' && <ArrowUp className="w-3.5 h-3.5" />}
                  {key.action === 'backspace' && <Delete className="w-4 h-4" />}
                  {key.action === 'done' && <CornerDownLeft className="w-4 h-4" />}
                  <span className="truncate">{key.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
