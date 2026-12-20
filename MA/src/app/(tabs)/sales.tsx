import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { FlatList, Text, View } from "react-native";
import { Badge, Btn, Empty, ErrorBox, Loading, OfflineBanner } from "@/components/ui";
import { cachedGet, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { C, fmtDate, money } from "@/theme";

interface Inv { id: string; invoice_no: string; invoice_date: string; customer_name: string; total: number; due_amount: number; payment_mode: string; status: string }
export default function Sales() {
  const router = useRouter();
  const { branchId, can } = useAuth();
  const q = useQuery({ queryKey: ["invoices", branchId], queryFn: () => cachedGet<{ results: Inv[] }>("/invoices/", { page_size: 40 }), enabled: can("sales") });
  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {can("pos", "create") && <Btn title="New sale" icon="add-circle" onPress={() => router.push("/sale/new")} />}
      {q.data?.offline && <OfflineBanner at={q.data.syncedAt} />}
      {!can("sales") ? <Empty text="Your role cannot view sales history." /> : q.isLoading ? <Loading /> : q.isError ? <ErrorBox text={errorMessage(q.error)} onRetry={() => q.refetch()} /> : (
        <FlatList data={q.data?.data.results ?? []} keyExtractor={(r) => r.id} refreshing={q.isRefetching} onRefresh={() => q.refetch()} contentContainerStyle={{ gap: 8, paddingBottom: 24 }} ListEmptyComponent={<Empty text="No invoices yet." />}
          renderItem={({ item: r }) => (
            <View style={{ backgroundColor: "#fff", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border, flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: "700", color: C.text }}>{r.invoice_no}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{r.customer_name} · {fmtDate(r.invoice_date)}</Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}><Badge text={r.payment_mode.toUpperCase()} />{r.status === "cancelled" && <Badge text="Cancelled" tone="red" />}{Number(r.due_amount) > 0 && <Badge text={`Due ${money(r.due_amount)}`} tone="amber" />}</View></View>
              <Text style={{ fontSize: 18, fontWeight: "800", color: C.navy }}>{money(r.total)}</Text>
            </View>
          )} />
      )}
    </View>
  );
}
