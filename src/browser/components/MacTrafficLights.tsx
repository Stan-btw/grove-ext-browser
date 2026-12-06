import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

/** macOS traffic-light buttons (close / minimize / zoom) for undecorated windows */
export function MacTrafficLights({ className }: { className?: string }) {
  const handleClose = () => {
    if (window.grove?.window?.close) {
      window.grove.window.close();
    } else {
      try {
        getCurrentWindow().close();
      } catch {
        window.close();
      }
    }
  };

  const handleMinimize = () => {
    if (window.grove?.window?.minimize) {
      window.grove.window.minimize();
    } else {
      try {
        getCurrentWindow().minimize();
      } catch {}
    }
  };

  const handleMaximize = () => {
    if ((window.grove as any)?.window?.toggleMaximize) {
      (window.grove as any).window.toggleMaximize();
    } else {
      try {
        getCurrentWindow().toggleMaximize();
      } catch {}
    }
  };

  return (
    <div
      className={`group flex shrink-0 items-center gap-2 select-none ${className || ''}`}
      data-no-drag="true"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={handleClose}
        className="relative flex size-3 items-center justify-center rounded-full bg-[#ff5f56] border border-[#e0443e] hover:opacity-100 opacity-90 transition-all cursor-pointer"
        title="Close"
      >
        <span className="opacity-0 group-hover:opacity-100 text-[8px] font-bold leading-none text-black/75 transition-opacity select-none">
          ✕
        </span>
      </button>
      <button
        type="button"
        aria-label="Minimize"
        onClick={handleMinimize}
        className="relative flex size-3 items-center justify-center rounded-full bg-[#ffbd2e] border border-[#dea123] hover:opacity-100 opacity-90 transition-all cursor-pointer"
        title="Minimize"
      >
        <span className="opacity-0 group-hover:opacity-100 text-[9px] font-bold leading-none text-black/75 transition-opacity -translate-y-px select-none">
          –
        </span>
      </button>
      <button
        type="button"
        aria-label="Zoom"
        onClick={handleMaximize}
        className="relative flex size-3 items-center justify-center rounded-full bg-[#27c93f] border border-[#1aab29] hover:opacity-100 opacity-90 transition-all cursor-pointer"
        title="Maximize"
      >
        <span className="opacity-0 group-hover:opacity-100 text-[8px] font-bold leading-none text-black/75 transition-opacity select-none">
          +
        </span>
      </button>
    </div>
  );
}
