/**
 * Role-aware sidebar. Desktop: fixed left column. Mobile: bottom tab bar.
 * Nav items are determined solely by the current activeRole.
 */
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import type { EndUserRole } from "@kaufbau/shared-types";

import { useSession } from "@/providers/SessionProvider";

type NavItem = { label: string; to: string };

const NAV_ITEMS: Record<EndUserRole, NavItem[]> = {
  buyer: [
    { label: "nav.searches", to: "/app/buyer/searches" },
    { label: "nav.favorites", to: "/app/buyer/favorites" },
    { label: "nav.inbox", to: "/app/buyer/inbox" },
    { label: "nav.offers", to: "/app/buyer/offers" },
  ],
  seller: [
    { label: "nav.listings", to: "/app/seller/listings" },
    { label: "nav.inquiries", to: "/app/seller/inquiries" },
    { label: "nav.deals", to: "/app/seller/deals" },
    { label: "nav.inbox", to: "/app/seller/inbox" },
  ],
  renter: [
    { label: "nav.searches", to: "/app/renter/searches" },
    { label: "nav.applications", to: "/app/renter/applications" },
    { label: "nav.inbox", to: "/app/renter/inbox" },
  ],
  landlord: [
    { label: "nav.listings", to: "/app/landlord/listings" },
    { label: "nav.applicants", to: "/app/landlord/applicants" },
    { label: "nav.inbox", to: "/app/landlord/inbox" },
  ],
};

const itemClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
  }`;

export function Sidebar() {
  const { activeRole } = useSession();
  const { t } = useTranslation();
  if (!activeRole) return null;

  const items = NAV_ITEMS[activeRole];

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-56 shrink-0 border-r border-zinc-200 bg-white px-3 py-4 gap-1">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} className={itemClass}>
            {t(item.label)}
          </NavLink>
        ))}
      </aside>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-zinc-200 flex z-50">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center py-2 text-xs font-medium ${isActive ? "text-zinc-900" : "text-zinc-400"}`
            }
          >
            {t(item.label)}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
