import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

function NavItem({ to, label }: { to: string; label: string }) {
  const { pathname } = useLocation();
  const isActive = pathname === to;
  return (
    <Link
      to={to}
      className={cn(
        "text-sm font-medium transition-colors",
        isActive
          ? "text-primary"
          : "text-secondary-foreground hover:text-primary"
      )}
    >
      {label}
    </Link>
  );
}

export default function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
  };

  const isAdmin = profile?.role === "admin";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-secondary">
      <div className="container flex h-16 items-center justify-between">
        {/* Left: Brand */}
        <Link to="/" className="font-display text-xl font-bold text-primary-foreground tracking-wide">
          Accadem-IA
        </Link>

        {/* Center: Navigation */}
        <nav className="hidden md:flex items-center gap-6">
          <NavItem to="/" label="Dashboard" />
          {isAdmin && (
            <>
              <NavItem to="/nuova-conversazione" label="Nuova conversazione" />
              <NavItem to="/gestione" label="Gestione conversazioni" />
              <NavItem to="/archivio" label="Archivio" />
            </>
          )}
          <NavItem to="/profilo" label="Profilo" />
        </nav>

        {/* Right: User info + logout */}
        <div className="flex items-center gap-4">
          <span className="text-sm text-secondary-foreground">
            {profile?.nome} {profile?.cognome}
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="text-secondary-foreground hover:text-primary">
                <LogOut className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Sei sicuro di voler uscire?</AlertDialogTitle>
                <AlertDialogDescription>
                  Verrai disconnesso dalla piattaforma.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>No</AlertDialogCancel>
                <AlertDialogAction onClick={handleLogout}>Sì</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </header>
  );
}
