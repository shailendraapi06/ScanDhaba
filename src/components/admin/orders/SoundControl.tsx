"use client";

import { Bell, BellOff, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SoundControlProps {
  soundAlertsEnabled: boolean;
  soundUnlocked: boolean;
  muted: boolean;
  onEnable: () => void;
  onToggleMute: () => void;
}

export function SoundControl({
  soundAlertsEnabled,
  soundUnlocked,
  muted,
  onEnable,
  onToggleMute,
}: SoundControlProps) {
  if (!soundAlertsEnabled) {
    return null;
  }

  if (!soundUnlocked) {
    return (
      <button
        type="button"
        onClick={onEnable}
        className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-label-md font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
      >
        <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>Enable sound</span>
      </button>
    );
  }

  const isOn = !muted;

  return (
    <button
      type="button"
      onClick={onToggleMute}
      aria-pressed={isOn}
      aria-label={isOn ? "Mute new order alerts" : "Unmute new order alerts"}
      className={cn(
        "inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full px-4 text-label-md font-semibold transition-colors",
        isOn
          ? "bg-success-container text-on-success-container"
          : "bg-surface-container text-on-surface-variant"
      )}
    >
      {isOn ? (
        <Bell className="h-5 w-5 shrink-0" aria-hidden="true" />
      ) : (
        <BellOff className="h-5 w-5 shrink-0" aria-hidden="true" />
      )}
      <span className="sm:hidden">{isOn ? "Sound On" : "Sound Off"}</span>
      <span className="hidden sm:inline">
        {isOn ? "Sound Alert: On" : "Sound Alert: Off"}
      </span>
    </button>
  );
}
