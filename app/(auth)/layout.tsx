import type { ReactNode } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForceLightTheme } from "@/components/theme/ForceLightTheme";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ForceLightTheme />
      <AuthShell>{children}</AuthShell>
    </>
  );
}
