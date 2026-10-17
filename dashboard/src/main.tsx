import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

createRoot(rootElement).render(
  <StrictMode>
    {/* Hash routing keeps the SPA independent of its server mount path */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
