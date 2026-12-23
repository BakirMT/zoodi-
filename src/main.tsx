import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { isAdminRoute } from "./utils/authUtils";

createRoot(document.getElementById("root")!).render(<App />);

// Register lightweight service worker on customer storefront routes only
if (
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  !isAdminRoute(window.location.pathname)
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration errors in restricted preview/dev contexts
    });
  });
}
