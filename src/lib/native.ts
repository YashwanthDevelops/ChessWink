"use client";

import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

export type HapticKind = "move" | "capture" | "check" | "success" | "warning";

export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

export function triggerHaptic(kind: HapticKind): void {
  if (!isNativeApp()) return;
  try {
    switch (kind) {
      case "move":
        void Haptics.impact({ style: ImpactStyle.Light });
        break;
      case "capture":
        void Haptics.impact({ style: ImpactStyle.Medium });
        break;
      case "check":
        void Haptics.impact({ style: ImpactStyle.Heavy });
        break;
      case "success":
        void Haptics.notification({ type: NotificationType.Success });
        break;
      case "warning":
        void Haptics.notification({ type: NotificationType.Warning });
        break;
    }
  } catch {
    // Ignore haptic errors on devices without a vibration motor
  }
}

export function initNativeShell(): () => void {
  if (!isNativeApp()) return () => {};

  document.documentElement.dataset.nativeApp = Capacitor.getPlatform();

  void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  void StatusBar.setBackgroundColor({ color: "#141416" }).catch(() => {});
  void SplashScreen.hide().catch(() => {});

  const backHandle = App.addListener("backButton", ({ canGoBack }) => {
    const openDialog = document.querySelector('[role="dialog"]');
    if (openDialog) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return;
    }
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    if (canGoBack && path !== "/") {
      window.history.back();
      return;
    }
    void App.exitApp();
  });

  return () => {
    void backHandle.then((h) => h.remove()).catch(() => {});
  };
}
