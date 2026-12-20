import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Badge, Empty, ErrorBox, Loading, OfflineBanner } from "@/components/ui";
import { cachedGet, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { C, fmtDate } from "@/theme";

interface B { id: string; medicine_label: string; batch_no: string; expiry_date: string; qty: number; quarantine_qty: number; days_to_expiry: number }
export default function Expiry() {
  const branchId = useAuth((s) => s.branchId);
  const [view, setView] = useState("near");
  const q = useQuery({ queryKey: ["expiry", branchId, view], queryFn: () => cachedGet<{ results: B[] }>("/batches/", { view, days: 90, page_size: 60 }) });
  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[["near", "Near expiry"], ["expired", "Expired"], ["quarantine", "Quarantine"]].map(([v, l]) => <Pressable key={v} onPress={() => setView(v)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: view === v ? C.navy : "#fff", borderWidth: 1, borderColor: C.border }}><Text style={{ color: view === v ? "#fff" : C.navy, fontWeight: "600" }}>{l}</Text></Pressable>)}
      </View>
      {q.data?.offline && <OfflineBanner at={q.data.syncedAt} />}
      {q.isLoading ? <Loading /> : q.isError ? <ErrorBox text={errorMessage(q.error)} onRetry={() => q.refetch()} /> : (
        <FlatList data={q.data?.data.results ?? []} keyExtractor={(b) => b.id} ListEmptyComponent={<Empty icon="checkmark-circle-outline" text="Nothing here — all clear." />} contentContainerStyle={{ gap: 8 }}
          renderItem={({ item: b }) => <View style={{ backgroundColor: "#fff", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border, flexDirection: "row", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: "700" }}>{b.medicine_label}</Text><Text style={{ color: C.muted, fontSize: 12 }}>Batch {b.batch_no} · {fmtDate(b.expiry_date)}</Text></View>
            <View style={{ alignItems: "flex-end", gap: 4 }}><Text style={{ fontWeight: "800", fontSize: 16 }}>{b.qty + b.quarantine_qty}</Text><Badge text={b.days_to_expiry < 0 ? `Expired ${Math.abs(b.days_to_expiry)}d` : `${b.days_to_expiry}d left`} tone={b.days_to_expiry <= 30 ? "red" : "amber"} /></View></View>} />
      )}
    </View>
  );
}
