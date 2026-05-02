import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
  compact?: boolean;
}

export default function LanguageSwitcher({ className, compact = false }: Props) {
  const { i18n, t } = useTranslation();
  const current = i18n.language?.startsWith("en") ? "en" : "it";

  const change = (lng: "it" | "en") => {
    if (lng !== current) i18n.changeLanguage(lng);
    document.documentElement.lang = lng;
  };

  return (
    <div
      role="group"
      aria-label={t("language.switchTo")}
      className={cn(
        "inline-flex items-center rounded-md border border-border overflow-hidden bg-background/40",
        className
      )}
    >
      {(["it", "en"] as const).map((lng) => {
        const active = current === lng;
        return (
          <button
            key={lng}
            type="button"
            onClick={() => change(lng)}
            aria-pressed={active}
            aria-label={lng === "it" ? t("language.italian") : t("language.english")}
            className={cn(
              "uppercase text-xs font-semibold px-2 transition-colors",
              compact ? "min-h-[32px] min-w-[32px]" : "min-h-[44px] min-w-[44px]",
              active
                ? "bg-primary text-primary-foreground"
                : "text-secondary-foreground hover:bg-secondary/80"
            )}
          >
            {lng}
          </button>
        );
      })}
    </div>
  );
}
