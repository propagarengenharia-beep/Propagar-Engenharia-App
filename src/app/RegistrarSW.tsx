"use client";
import { useEffect } from "react";
// Liga o service worker para todos (guarda as fotos no celular e recebe notificações).
export default function RegistrarSW() {
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
