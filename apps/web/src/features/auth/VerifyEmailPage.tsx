import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { authApi } from "./api/auth.api";
import { AuthLayout } from "./AuthLayout";

type State = "loading" | "success" | "error";

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setState("error");
      return;
    }
    authApi
      .verifyEmail(token)
      .then(() => setState("success"))
      .catch(() => setState("error"));
  }, [params]);

  return (
    <AuthLayout>
      <div className="text-center py-4">
        {state === "loading" && <p className="text-zinc-500">{t("auth.verify.loading")}</p>}
        {state === "success" && (
          <>
            <div className="text-4xl mb-4">✅</div>
            <h1 className="text-xl font-semibold mb-2">{t("auth.verify.success")}</h1>
            <Link to="/login" className="mt-4 inline-block text-sm underline text-zinc-600">
              {t("auth.login.title")} →
            </Link>
          </>
        )}
        {state === "error" && (
          <>
            <div className="text-4xl mb-4">❌</div>
            <h1 className="text-xl font-semibold mb-2">{t("auth.verify.error")}</h1>
            <Link to="/login" className="mt-4 inline-block text-sm underline text-zinc-600">
              {t("auth.login.title")}
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
