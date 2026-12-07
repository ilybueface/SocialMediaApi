import { Outlet } from "react-router";
import { ToastProvider } from "@/components/toast/ToastProvider";

export function RootLayout() {
  return (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  );
}
