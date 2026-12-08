import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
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
import LanguageSwitcher from "@/components/LanguageSwitcher";

function NavItem({ to, label, onClick }: { to: string; label: string; onClick?: () => void }) {
  const { pathname } = useLocation();
  const isActive = pathname === to;
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "text-[13px] font-medium transition-colors",
        isActive
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground"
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
        "block py-3 px-4 text-[13px] font-medium rounded-xl transition-colors min-h-[44px] flex items-center",
        isActive
          ? "text-foreground bg-white/10"
          : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
      )}
    >
      {label}
    </Link>
  );
}

export default function AppHeader() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const closeMobile = () => setMobileOpen(false);
  const isAdmin = profile?.role === "super_admin" || profile?.role === "sub_admin";
  const isGuest = !!profile?.is_guest;
  const displayName = isGuest
    ? t("auth.guest")
    : `${profile?.nome ?? ""} ${profile?.cognome ?? ""}`.trim();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-md">
      <div className="container flex h-14 sm:h-16 items-center justify-between">
        {/* Left: Brand + Mobile hamburger */}
        <div className="flex items-center gap-2">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden text-foreground min-h-[44px] min-w-[44px]">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-card border-border">
              <SheetHeader className="text-left pb-4">
                <SheetTitle className="text-lg font-semibold tracking-tight text-foreground">
                  Accadem-IA
                </SheetTitle>
                <p className="text-xs text-muted-foreground">
                  {displayName}
                </p>
                <div className="pt-2">
                  <LanguageSwitcher />
                </div>
              </SheetHeader>
              <nav className="flex flex-col gap-1">
                <MobileNavItem to="/" label={t("nav.dashboard")} onClick={closeMobile} />
                {isAdmin && (
                  <>
                    <MobileNavItem to="/nuova-conversazione" label={t("nav.newConversation")} onClick={closeMobile} />
                    <MobileNavItem to="/gestione" label={t("nav.manage")} onClick={closeMobile} />
                    <MobileNavItem to="/archivio" label={t("nav.archive")} onClick={closeMobile} />
                  </>
                )}
                {!isGuest && (
                  <MobileNavItem to="/profilo" label={t("nav.profile")} onClick={closeMobile} />
                )}
              </nav>
            </SheetContent>
          </Sheet>

          <Link to="/" className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            Accadem-IA
          </Link>
        </div>

        {/* Center: Navigation — desktop only */}
        <nav className="hidden md:flex items-center gap-6">
          <NavItem to="/" label={t("nav.dashboard")} />
          {isAdmin && (
            <>
              <NavItem to="/nuova-conversazione" label={t("nav.newConversation")} />
              <NavItem to="/gestione" label={t("nav.manage")} />
              <NavItem to="/archivio" label={t("nav.archive")} />
            </>
          )}
          {!isGuest && (
            <NavItem to="/profilo" label={t("nav.profile")} />
          )}
        </nav>

        {/* Right: Lang switcher (desktop) + User info + logout */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden md:block">
            <LanguageSwitcher compact />
          </div>
          <span className="hidden sm:inline text-sm text-muted-foreground">
            {displayName}
          </span>
          {!isGuest && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  className="h-10 gap-2 px-3 text-[13px] font-medium"
                >
                  <LogOut className="h-4 w-4" />
                  {t("nav.logout")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("auth.logoutTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("auth.logoutDesc")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.no")}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleLogout}>{t("common.yes")}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
    </header>
  );
}
