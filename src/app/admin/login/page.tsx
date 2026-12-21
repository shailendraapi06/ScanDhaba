import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LoginForm } from "@/components/admin/LoginForm";

async function LoginGate() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/admin");
  }

  return <LoginForm />;
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginGate />
    </Suspense>
  );
}
