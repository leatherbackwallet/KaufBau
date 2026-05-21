import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { authApi } from "./api/auth.api";
import { AuthLayout } from "./AuthLayout";
import { FormField } from "./components/FormField";
import { useSession } from "@/providers/SessionProvider";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Required"),
});
type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await authApi.login(values.email, values.password);
      await refresh();
      navigate("/app");
    } catch (err) {
      setServerError((err as { message?: string }).message ?? t("auth.error.generic"));
    }
  };

  return (
    <AuthLayout>
      <h1 className="text-xl font-semibold text-zinc-900 mb-6">{t("auth.login.title")}</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <FormField
          id="email"
          label={t("auth.fields.email")}
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <FormField
          id="password"
          label={t("auth.fields.password")}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        {serverError && <p className="text-sm text-red-600">{serverError}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-50"
        >
          {isSubmitting ? t("auth.login.loading") : t("auth.login.submit")}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-zinc-500">
        <Link to="/forgot-password" className="underline hover:text-zinc-900">
          {t("auth.login.forgotPassword")}
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-zinc-500">
        {t("auth.login.noAccount")}{" "}
        <Link to="/signup" className="font-medium underline hover:text-zinc-900">
          {t("auth.login.signupLink")}
        </Link>
      </p>
    </AuthLayout>
  );
}
