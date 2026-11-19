import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@mercurjs/vendor/index.css";
import App from "@mercurjs/vendor";
import { PoweredBy } from "./components/powered-by";
import "./labayak-theme.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <PoweredBy />
  </StrictMode>,
);
