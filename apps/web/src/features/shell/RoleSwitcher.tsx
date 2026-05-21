/** Tab strip showing the user's assigned roles. Calls PATCH /me/active-role on click. */
import { useTranslation } from "react-i18next";

import type { EndUserRole } from "@kaufbau/shared-types";

import { meApi } from "@/features/auth/api/auth.api";
import { useSession } from "@/providers/SessionProvider";

const ROLE_LABELS: Record<EndUserRole, string> = {
  buyer: "Käufer",
  seller: "Verkäufer",
  renter: "Mieter",
  landlord: "Vermieter",
};

export function RoleSwitcher() {
  const { user, activeRole, setActiveRole } = useSession();
  const { t } = useTranslation();

  if (!user || user.roles.length <= 1) return null;

  const handleSwitch = async (role: EndUserRole) => {
    if (role === activeRole) return;
    await meApi.setActiveRole(role);
    setActiveRole(role);
  };

  return (
    <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
      {user.roles.map((role) => (
        <button
          key={role}
          onClick={() => void handleSwitch(role)}
          className={`rounded-md px-3 py-1 text-sm font-medium transition ${
            role === activeRole
              ? "bg-white text-zinc-900 shadow-sm"
              : "text-zinc-500 hover:text-zinc-900"
          }`}
          aria-label={t("shell.switchRole", { role: ROLE_LABELS[role] })}
        >
          {ROLE_LABELS[role]}
        </button>
      ))}
    </div>
  );
}
