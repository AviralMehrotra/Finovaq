import { Suspense } from "react";
import LoginForm from "./_components/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950">
          <div className="text-sm font-semibold text-slate-500 dark:text-zinc-400">
            Loading security check...
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
