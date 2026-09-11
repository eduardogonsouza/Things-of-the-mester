import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/Tooltip";
import { Toaster } from "@/components/Toaster";
import { AuthProvider } from "@/components/AuthProvider";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { AppRoutes } from "@/router";
import { queryClient } from "@/api/queryClient";
import "@/styles/styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppErrorBoundary>
            <AppRoutes />
          </AppErrorBoundary>
          <Toaster position="top-center" theme="dark" visibleToasts={3} />
        </TooltipProvider>
        </QueryClientProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
