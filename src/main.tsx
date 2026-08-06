import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { App } from "./App";
import "./styles.css";
import "./styles/menu-layout.css";
import "./styles/player-monitor.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider>
      <App />
      <Toaster position="top-center" theme="dark" visibleToasts={3} />
    </TooltipProvider>
  </StrictMode>,
);
