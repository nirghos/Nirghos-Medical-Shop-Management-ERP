"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/common/ui";
import { HOME_ROUTE } from "@/config/navigation";
import { useAuth } from "@/store/auth";

export default function Home() {
  const router = useRouter();
  const { hydrated, access, user } = useAuth();
  useEffect(() => {
    if (!hydrated) return;
    router.replace(access ? (user?.is_superuser && !user.business ? "/super-admin" : (HOME_ROUTE[user?.home_page ?? "dashboard"] ?? "/dashboard")) : "/login");
  }, [hydrated, access, user, router]);
  return <Spinner className="py-40" />;
}
