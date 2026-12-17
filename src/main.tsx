import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/lena.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Lena View mount failed: #root element not found.");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
