import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { authApi } from "./api/auth.api";
import { AuthLayout } from "./AuthLayout";
import { FormField } from "./components/FormField";

const schema = z.object({ email: z.string().email() });
type FormValues = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    await authApi.forgotPassword(values.email);
    // Always show success to prevent email enumeration.
    setSent(true);
  };

  if (sent) {
    return (
      <AuthLayout>
        <div className="text-center">
          <div className="text-4xl mb-4">✉️</div>
          <h1 className="text-xl font-semibold mb-2">{t("auth.forgotPwd.sentTitle")}</h1>
          <p className="text-sm text-zinc-500">{t("auth.forgotPwd.sentDesc")}</p>
          <Link to="/login" className="mt-6 inline-block text-sm underline text-zinc-600">
            ← {t("auth.login.title")}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-xl font-semibold mb-1">{t("auth.forgotPwd.title")}</h1>
      <p className="text-sm text-zinc-500 mb-6">{t("auth.forgotPwd.desc")}</p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <FormField
          id="email"
          label={t("auth.fields.email")}
          type="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {isSubmitting ? "..." : t("auth.forgotPwd.submit")}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/login" className="underline text-zinc-500">
          ← {t("auth.login.title")}
        </Link>
      </p>
    </AuthLayout>
  );
}
