import { Outlet } from "react-router-dom";
import AppHeader from "./AppHeader";
import PoweredByAlta from "./PoweredByAlta";

export default function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <PoweredByAlta variant="dark" />
    </div>
  );
}
