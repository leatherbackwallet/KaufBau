import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";

import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { VerifyEmailPage } from "@/features/auth/VerifyEmailPage";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { AppShell } from "@/features/shell/AppShell";
import { HomePage } from "@/routes/(public)/HomePage";
import { PublicLayout } from "./layouts/PublicLayout";

function Placeholder({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-zinc-400">
      <p className="text-lg font-medium">{title}</p>
      <p className="text-sm mt-1">Coming soon</p>
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    children: [{ index: true, element: <HomePage /> }],
  },
  { path: "/login", element: <LoginPage /> },
  { path: "/signup", element: <SignupPage /> },
  { path: "/verify-email", element: <VerifyEmailPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  {
    path: "/app",
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="buyer/searches" replace /> },
      { path: "buyer/searches", element: <Placeholder title="Suchen" /> },
      { path: "buyer/favorites", element: <Placeholder title="Favoriten" /> },
      { path: "buyer/inbox", element: <Placeholder title="Posteingang" /> },
      { path: "buyer/offers", element: <Placeholder title="Angebote" /> },
      { path: "seller/listings", element: <Placeholder title="Inserate" /> },
      { path: "seller/inquiries", element: <Placeholder title="Anfragen" /> },
      { path: "seller/deals", element: <Placeholder title="Deals" /> },
      { path: "seller/inbox", element: <Placeholder title="Posteingang" /> },
      { path: "renter/searches", element: <Placeholder title="Suchen" /> },
      { path: "renter/applications", element: <Placeholder title="Bewerbungen" /> },
      { path: "renter/inbox", element: <Placeholder title="Posteingang" /> },
      { path: "landlord/listings", element: <Placeholder title="Inserate" /> },
      { path: "landlord/applicants", element: <Placeholder title="Bewerber" /> },
      { path: "landlord/inbox", element: <Placeholder title="Posteingang" /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
