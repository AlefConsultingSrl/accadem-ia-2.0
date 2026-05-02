import altaLogoBlack from "@/assets/alta-logo-black.png";
import altaLogoWhite from "@/assets/alta-logo-white.png";
import { useTranslation } from "react-i18next";

interface PoweredByAltaProps {
  /** "dark" = dark background → white logo, "light" = light background → black logo */
  variant?: "dark" | "light";
  className?: string;
}

export default function PoweredByAlta({ variant = "light", className = "" }: PoweredByAltaProps) {
  const { t } = useTranslation();
  const logo = variant === "dark" ? altaLogoWhite : altaLogoBlack;
  const textColor = variant === "dark" ? "text-secondary-foreground" : "text-muted-foreground";

  return (
    <div className={`flex items-center justify-center gap-1.5 py-4 opacity-50 ${className}`}>
      <span className={`text-xs ${textColor}`}>{t("footer.poweredBy")}</span>
      <a href="https://altasystem.it/" target="_blank" rel="noopener noreferrer">
        <img src={logo} alt="Alta System" className="h-4" />
      </a>
    </div>
  );
}
