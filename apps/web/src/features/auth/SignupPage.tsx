/**
 * 3-step signup wizard:
 *  1. Email + password
 *  2. Role selection (multi)
 *  3. "Check your email" confirmation
 */
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import type { EndUserRole } from "@kaufbau/shared-types";

import { authApi } from "./api/auth.api";
import { AuthLayout } from "./AuthLayout";
import { FormField } from "./components/FormField";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Min. 8 Zeichen"),
});
type CredValues = z.infer<typeof credentialsSchema>;

const ALL_ROLES: { role: EndUserRole; label: string; desc: string }[] = [
  { role: "buyer", label: "Käufer", desc: "Immobilien kaufen" },
  { role: "seller", label: "Verkäufer", desc: "Immobilien verkaufen" },
  { role: "renter", label: "Mieter", desc: "Mietobjekte suchen" },
  { role: "landlord", label: "Vermieter", desc: "Mietobjekte anbieten" },
];

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [credentials, setCredentials] = useState<CredValues | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<EndUserRole[]>(["buyer"]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredValues>({
    resolver: zodResolver(credentialsSchema),
  });

  const handleCredentials = (values: CredValues) => {
    setCredentials(values);
    setStep(2);
  };

  const toggleRole = (role: EndUserRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role)
        ? prev.length > 1
          ? prev.filter((r) => r !== role)
          : prev
        : [...prev, role],
    );
  };

  const handleRegister = async () => {
    if (!credentials) return;
    setIsSubmitting(true);
    setServerError(null);
    try {
      await authApi.register({ ...credentials, locale: "de", roles: selectedRoles });
      setStep(3);
    } catch (err) {
      setServerError((err as { message?: string }).message ?? t("auth.error.generic"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === 3) {
    return (
      <AuthLayout>
        <div className="text-center">
          <div className="text-4xl mb-4">✉️</div>
          <h1 className="text-xl font-semibold mb-2">{t("auth.signup.checkEmail")}</h1>
          <p className="text-sm text-zinc-500">{t("auth.signup.checkEmailDesc")}</p>
          <button
            onClick={() => navigate("/login")}
            className="mt-6 text-sm underline text-zinc-600"
          >
            {t("auth.login.title")} →
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="flex items-center gap-2 mb-6">
        {[1, 2].map((s) => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full ${step >= s ? "bg-zinc-900" : "bg-zinc-200"}`}
          />
        ))}
      </div>
      <h1 className="text-xl font-semibold text-zinc-900 mb-6">{t("auth.signup.title")}</h1>

      {step === 1 && (
        <form onSubmit={handleSubmit(handleCredentials)} className="flex flex-col gap-4">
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
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <button
            type="submit"
            className="mt-2 rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            {t("auth.signup.next")}
          </button>
          <p className="text-center text-sm text-zinc-500">
            {t("auth.signup.haveAccount")}{" "}
            <Link to="/login" className="underline">
              {t("auth.login.title")}
            </Link>
          </p>
        </form>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-zinc-600">{t("auth.signup.selectRoles")}</p>
          <div className="grid grid-cols-2 gap-3">
            {ALL_ROLES.map(({ role, label, desc }) => (
              <button
                key={role}
                type="button"
                onClick={() => toggleRole(role)}
                className={`rounded-xl border p-3 text-left transition ${selectedRoles.includes(role) ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900" : "border-zinc-200 hover:border-zinc-400"}`}
              >
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-zinc-500">{desc}</p>
              </button>
            ))}
          </div>
          {serverError && <p className="text-sm text-red-600">{serverError}</p>}
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setStep(1)}
              className="flex-1 rounded-lg border border-zinc-300 py-2 text-sm hover:bg-zinc-50"
            >
              {t("auth.signup.back")}
            </button>
            <button
              onClick={handleRegister}
              disabled={isSubmitting}
              className="flex-1 rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              {isSubmitting ? "..." : t("auth.signup.create")}
            </button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
