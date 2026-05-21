import { createBrowserRouter } from "react-router-dom";

import { PublicLayout } from "@/app/layouts/PublicLayout";
import { HomePage } from "@/routes/(public)/HomePage";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [{ path: "/", element: <HomePage /> }],
  },
]);
