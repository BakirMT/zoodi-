import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

import { isOneSignalConfigured } from "./services/oneSignal";

createRoot(document.getElementById("root")!).render(<App />);

// When OneSignal is configured, OneSignal.init registers /OneSignalSDKWorker.js at scope "/".
// Only register the fallback /sw.js when OneSignal is unconfigured to avoid conflicting SWs on scope "/".
if (
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  !isOneSignalConfigured()
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration errors in restricted preview/dev contexts
    });
  });
}
