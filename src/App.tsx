import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppLayout from "@/components/AppLayout";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import NuovaConversazione from "./pages/NuovaConversazione";
import Logica from "./pages/Logica";
import Conversazione from "./pages/Conversazione";
import Archivio from "./pages/Archivio";
import GestioneConversazioni from "./pages/GestioneConversazioni";
import ModificaConversazione from "./pages/ModificaConversazione";
import ModificaLogica from "./pages/ModificaLogica";
import NotFound from "./pages/NotFound";
import { accademRouterBasename } from "./lib/app-base";

const queryClient = new QueryClient();

const router = createBrowserRouter([
  {
    path: "/admin",
    element: <Auth />,
  },
  {
    path: "/auth",
    element: <Auth />,
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: "/", element: <Index /> },
      { path: "/profilo", element: <Profile /> },
      { path: "/nuova-conversazione", element: <NuovaConversazione /> },
      { path: "/logica/:conversationId", element: <Logica /> },
      { path: "/conversazione/:conversationId", element: <Conversazione /> },
      { path: "/archivio", element: <Archivio /> },
      { path: "/gestione", element: <GestioneConversazioni /> },
      { path: "/modifica-conversazione/:conversationId", element: <ModificaConversazione /> },
      { path: "/modifica-logica/:conversationId", element: <ModificaLogica /> },
    ],
  },
  {
    path: "*",
    element: <NotFound />,
  },
], { basename: accademRouterBasename(import.meta.env.BASE_URL) });

function HtmlLangSync() {
  const { i18n } = useTranslation();
  useEffect(() => {
    const lng = i18n.language?.startsWith("en") ? "en" : "it";
    document.documentElement.lang = lng;
  }, [i18n.language]);
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <HtmlLangSync />
      <Toaster />
      <Sonner />
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
