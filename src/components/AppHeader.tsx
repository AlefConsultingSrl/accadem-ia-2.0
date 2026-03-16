import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut, Menu } from "lucide-react";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function NavItem({ to, label, onClick }: { to: string; label: string; onClick?: () => void }) {
  const { pathname } = useLocation();
  const isActive = pathname === to;
  return (
    <Link
      to={to}
      onClick={onClick}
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

function MobileNavItem({ to, label, onClick }: { to: string; label: string; onClick?: () => void }) {
  const { pathname } = useLocation();
  const isActive = pathname === to;
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "block py-3 px-4 text-base font-medium rounded-md transition-colors min-h-[44px] flex items-center",
        isActive
          ? "text-primary bg-primary/10"
          : "text-secondary-foreground hover:bg-secondary/80"
      )}
    >
      {label}
    </Link>
  );
}

export default function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
  };

  const closeMobile = () => setMobileOpen(false);
  const isAdmin = profile?.role === "admin";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-secondary">
      <div className="container flex h-14 sm:h-16 items-center justify-between">
        {/* Left: Brand + Mobile hamburger */}
        <div className="flex items-center gap-2">
          {/* Hamburger — mobile only */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden text-secondary-foreground min-h-[44px] min-w-[44px]">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-secondary border-border">
              <SheetHeader className="text-left pb-4">
                <SheetTitle className="font-display text-lg text-primary-foreground">
                  Accadem-IA
                </SheetTitle>
                <p className="text-xs text-muted-foreground">
                  {profile?.nome} {profile?.cognome}
                </p>
              </SheetHeader>
              <nav className="flex flex-col gap-1">
                <MobileNavItem to="/" label="Dashboard" onClick={closeMobile} />
                {isAdmin && (
                  <>
                    <MobileNavItem to="/nuova-conversazione" label="Nuova conversazione" onClick={closeMobile} />
                    <MobileNavItem to="/gestione" label="Gestione conversazioni" onClick={closeMobile} />
                    <MobileNavItem to="/archivio" label="Archivio" onClick={closeMobile} />
                  </>
                )}
                <MobileNavItem to="/profilo" label="Profilo" onClick={closeMobile} />
              </nav>
            </SheetContent>
          </Sheet>

          <Link to="/" className="font-display text-lg sm:text-xl font-bold text-primary-foreground tracking-wide">
            Accadem-IA
          </Link>
        </div>

        {/* Center: Navigation — desktop only */}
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
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden sm:inline text-sm text-secondary-foreground">
            {profile?.nome} {profile?.cognome}
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="text-secondary-foreground hover:text-primary min-h-[44px] min-w-[44px]">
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
