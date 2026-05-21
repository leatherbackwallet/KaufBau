import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type HealthResponse = {
  status: "ok" | "degraded";
  commit: string;
  env: string;
  subsystems: { mongo: string };
  timestamp: string;
};

export function HomePage(): JSX.Element {
  const { t } = useTranslation();

  const { data, isLoading, error } = useQuery<HealthResponse, { message: string }>({
    queryKey: ["health"],
    queryFn: () => apiRequest<HealthResponse>("/health"),
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-12">
      <section className="flex flex-col gap-4">
        <h1 className="text-balance text-4xl font-semibold tracking-tight md:text-5xl">
          {t("home.heroTitle")}
        </h1>
        <p className="text-balance text-lg text-muted-foreground">{t("home.heroSubtitle")}</p>
        <div className="flex flex-wrap gap-3">
          <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            {t("home.ctaPrimary")}
          </button>
          <button className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
            {t("home.ctaSecondary")}
          </button>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t("home.healthCheckTitle")}
        </h2>
        <div className="mt-3 flex items-center gap-3">
          <span
            className={cn(
              "inline-block size-2 rounded-full",
              isLoading && "bg-muted-foreground",
              data && "bg-emerald-500",
              error && "bg-destructive",
            )}
          />
          <p className="text-sm">
            {isLoading
              ? t("home.healthCheckLoading")
              : error
                ? t("home.healthCheckError")
                : t("home.healthCheckOk")}
          </p>
        </div>
        {data && (
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <dt>commit</dt>
            <dd className="font-mono text-foreground">{data.commit}</dd>
            <dt>env</dt>
            <dd className="font-mono text-foreground">{data.env}</dd>
            <dt>mongo</dt>
            <dd className="font-mono text-foreground">{data.subsystems.mongo}</dd>
            <dt>timestamp</dt>
            <dd className="font-mono text-foreground">{data.timestamp}</dd>
          </dl>
        )}
      </section>
    </div>
  );
}
