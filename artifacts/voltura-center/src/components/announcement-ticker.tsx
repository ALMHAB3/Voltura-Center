import { useListAnnouncements } from "@workspace/api-client-react";
import { useLang } from "@/lib/i18n";

export function AnnouncementTicker() {
  const { lang, t } = useLang();
  const announcements = useListAnnouncements({
    query: { refetchInterval: 60_000 },
  });
  const messages = announcements.data ?? [];

  if (!messages.length) return null;

  const group = (duplicate = false) => (
    <div
      className="announcement-ticker-group"
      aria-hidden={duplicate || undefined}
    >
      {messages.map((announcement) => (
        <span
          key={`${duplicate ? "copy-" : ""}${announcement.id}`}
          className="announcement-ticker-item"
          dir="auto"
        >
          {lang === "ar" ? announcement.messageArabic : announcement.messageEnglish}
          <span className="announcement-ticker-separator" aria-hidden="true">✦</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className="announcement-ticker"
      dir={lang === "ar" ? "rtl" : "ltr"}
      aria-label={t("إعلانات المتجر", "Store announcements")}
      data-testid="announcement-ticker"
    >
      <div className="announcement-ticker-viewport" aria-live="off">
        <div className="announcement-ticker-track">
          {group()}
          {group(true)}
        </div>
      </div>
    </div>
  );
}
