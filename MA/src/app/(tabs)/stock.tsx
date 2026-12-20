import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Badge, Empty, ErrorBox, Input, Loading, OfflineBanner } from "@/components/ui";
import { cachedGet, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { C, money } from "@/theme";

interface Row { id: string; name: string; sku: string; schedule: string; rack: string; available: number; min_stock: number; stock_value: number; state: string; quarantine: number; expired: number }

export default function Stock() {
  const router = useRouter();
  const branchId = useAuth((s) => s.branchId);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const q = useQuery({ queryKey: ["stock", branchId, search, state], queryFn: () => cachedGet<{ results: Row[] }>("/stock/overview/", { search: search || undefined, state: state || undefined }), placeholderData: (p) => p });
  return (
    <View style={{ flex: 1, padding: 16, gap: 10 }}>
      <Input icon="search" placeholder="Search medicine, generic, barcode…" value={search} onChangeText={setSearch} autoCorrect={false} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[["", "All"], ["low", "Low"], ["out", "Out"], ["ok", "In stock"]].map(([v, l]) => <Pressable key={v} onPress={() => setState(v)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: state === v ? C.navy : "#fff", borderWidth: 1, borderColor: C.border }}><Text style={{ color: state === v ? "#fff" : C.navy, fontWeight: "600" }}>{l}</Text></Pressable>)}
      </View>
      {q.data?.offline && <OfflineBanner at={q.data.syncedAt} />}
      {q.isLoading ? <Loading /> : q.isError ? <ErrorBox text={errorMessage(q.error)} onRetry={() => q.refetch()} /> : (
        <FlatList data={q.data?.data.results ?? []} keyExtractor={(r) => r.id} ListEmptyComponent={<Empty text="No medicines match." />} contentContainerStyle={{ gap: 8, paddingBottom: 24 }} refreshing={q.isRefetching} onRefresh={() => q.refetch()}
          renderItem={({ item: r }) => (
            <Pressable onPress={() => router.push(`/medicine/${r.id}`)} style={{ backgroundColor: "#fff", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", gap: 10 }} accessibilityRole="button" accessibilityLabel={r.name}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700", color: C.text, fontSize: 15 }}>{r.name}</Text>
                <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{r.rack ? `Rack ${r.rack} · ` : ""}Value {money(r.stock_value)}</Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>{r.schedule !== "none" && <Badge text={`Sch ${r.schedule}`} tone={r.schedule === "H" ? "amber" : "red"} />}{r.expired > 0 && <Badge text={`${r.expired} expired`} tone="red" />}{r.quarantine > 0 && <Badge text={`${r.quarantine} quarantine`} tone="blue" />}</View>
              </View>
              <View style={{ alignItems: "flex-end" }}><Text style={{ fontSize: 22, fontWeight: "800", color: r.state === "ok" ? C.navy : r.state === "low" ? C.amber : C.red }}>{r.available}</Text><Badge text={r.state === "ok" ? "In stock" : r.state === "low" ? "Low" : "Out"} tone={r.state === "ok" ? "green" : r.state === "low" ? "amber" : "red"} /></View>
            </Pressable>
          )} />
      )}
    </View>
  );
}
