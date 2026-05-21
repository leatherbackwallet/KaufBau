import { Link, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";

export function PublicLayout(): JSX.Element {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="container flex h-14 items-center justify-between">
          <Link to="/" className="font-semibold tracking-tight">
            {t("app.name")}
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link to="/" className="hover:text-foreground">
              {t("nav.home")}
            </Link>
            <button
              type="button"
              onClick={() => i18n.changeLanguage(i18n.language === "de" ? "en" : "de")}
              className="rounded-md border border-border px-2 py-1 text-xs uppercase hover:text-foreground"
            >
              {i18n.language === "de" ? "EN" : "DE"}
            </button>
          </nav>
        </div>
      </header>
      <main className="container flex-1 py-12">
        <Outlet />
      </main>
      <footer className="border-t border-border">
        <div className="container py-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} KaufBau — Impressum &amp; Datenschutz folgen vor Beta.
        </div>
      </footer>
    </div>
  );
}
