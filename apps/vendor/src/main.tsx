import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@mercurjs/vendor/index.css";
import App from "@mercurjs/vendor";
import { PoweredBy } from "./components/powered-by";
import "./labayak-theme.css";

// Light by default. Mercur would follow the device's dark mode; anyone who
// picks a theme in the user menu (Theme) keeps their choice.
try {
  if (!localStorage.getItem("medusa_admin_theme")) localStorage.setItem("medusa_admin_theme", "light");
} catch {
  /* storage blocked: Mercur falls back to the device setting */
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <PoweredBy />
  </StrictMode>,
);
