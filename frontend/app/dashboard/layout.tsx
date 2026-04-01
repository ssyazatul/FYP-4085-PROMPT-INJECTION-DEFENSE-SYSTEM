// app/dashboard/layout.tsx
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/dashboard/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Security Measure #3: Server-side auth check (defense in depth — middleware also checks)
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch user profile (includes role for admin check)
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar
        user={{
          id: user.id,
          email: user.email || "",
          fullName: profile?.full_name || "",
          role: profile?.role || "user",
        }}
        isAdmin={profile?.role === "admin"}
      />
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}