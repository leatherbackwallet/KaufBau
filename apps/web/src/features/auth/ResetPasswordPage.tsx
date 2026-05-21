import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { authApi } from "./api/auth.api";
import { AuthLayout } from "./AuthLayout";
import { FormField } from "./components/FormField";

const schema = z
  .object({
    newPassword: z.string().min(8, "Min. 8 Zeichen"),
    confirm: z.string(),
  })
  .refine((d) => d.newPassword === d.confirm, {
    message: "Passwords don't match",
    path: ["confirm"],
  });
type FormValues = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    const token = params.get("token") ?? "";
    setServerError(null);
    try {
      await authApi.resetPassword(token, values.newPassword);
      setDone(true);
    } catch (err) {
      setServerError((err as { message?: string }).message ?? t("auth.error.generic"));
    }
  };

  if (done) {
    return (
      <AuthLayout>
        <div className="text-center">
          <div className="text-4xl mb-4">🔑</div>
          <h1 className="text-xl font-semibold mb-2">{t("auth.resetPwd.doneTitle")}</h1>
          <Link to="/login" className="mt-4 inline-block text-sm underline text-zinc-600">
            {t("auth.login.title")} →
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-xl font-semibold mb-6">{t("auth.resetPwd.title")}</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <FormField
          id="newPassword"
          label={t("auth.fields.newPassword")}
          type="password"
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <FormField
          id="confirm"
          label={t("auth.fields.confirmPassword")}
          type="password"
          error={errors.confirm?.message}
          {...register("confirm")}
        />
        {serverError && <p className="text-sm text-red-600">{serverError}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {isSubmitting ? "..." : t("auth.resetPwd.submit")}
        </button>
      </form>
    </AuthLayout>
  );
}
