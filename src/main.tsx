import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Register lightweight service worker so PWA installability and OneSignal Web Push work cleanly.
// Fetch handler in public/sw.js strictly bypasses /admin, APIs, Auth, Cloudinary, and OneSignal.
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration errors in restricted preview/dev contexts
    });
  });
}
