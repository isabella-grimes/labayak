import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@mercurjs/admin/index.css";
import App from "@mercurjs/admin";
import { PoweredBy } from "./components/powered-by";
import "./labayak-theme.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <PoweredBy />
  </StrictMode>,
);
