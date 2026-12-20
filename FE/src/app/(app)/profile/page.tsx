"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card, PageHeader } from "@/components/common/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/utils";
import { useAuth } from "@/store/auth";

export default function Page() {
  const user = useAuth((s) => s.user);
  const [old, setOld] = useState("");
  const [nw, setNw] = useState("");
  const change = useMutation({ mutationFn: async () => api.post("/auth/change-password/", { old_password: old, new_password: nw }), onSuccess: () => { toast.success("Password changed"); setOld(""); setNw(""); }, onError: (e) => toast.error(errorMessage(e)) });
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="My profile" />
      <Card className="grid gap-3 p-5 text-sm sm:grid-cols-2">
        {[["Name", `${user?.first_name ?? ""} ${user?.last_name ?? ""}`], ["Username", user?.username], ["Email", user?.email], ["Role", user?.role_name ?? (user?.is_superuser ? "Super admin" : "")], ["Business", user?.business_name], ["Branch", user?.branch_name ?? "All branches"]].map(([k, v]) => <div key={String(k)}><div className="text-xs text-slate-500">{k}</div><div className="font-medium">{v || "—"}</div></div>)}
      </Card>
      <Card className="space-y-3 p-5"><h3 className="font-semibold">Change password</h3>
        <input type="password" className="input" placeholder="Current password" value={old} onChange={(e) => setOld(e.target.value)} />
        <input type="password" className="input" placeholder="New password (min 8 characters)" value={nw} onChange={(e) => setNw(e.target.value)} />
        <Button loading={change.isPending} disabled={!old || nw.length < 8} onClick={() => change.mutate()}>Update password</Button></Card>
    </div>
  );
}
