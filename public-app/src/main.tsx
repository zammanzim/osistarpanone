import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initPwaUpdater } from "./components/PwaUpdateNotice";
import "./index.css";
import App from "./App";

initPwaUpdater();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
