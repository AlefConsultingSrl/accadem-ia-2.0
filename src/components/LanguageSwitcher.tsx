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
        "inline-flex items-center rounded-xl border border-border bg-transparent p-1 font-sans text-[13px] font-medium",
        className,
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
              "uppercase rounded-lg transition-colors",
              compact ? "h-8 min-w-[32px] px-2" : "h-8 min-w-[44px] px-3",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {lng}
          </button>
        );
      })}
    </div>
  );
}
