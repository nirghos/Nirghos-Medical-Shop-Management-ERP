import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { Badge, Btn, Card, ErrorBox, Loading } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { useCart, type PMed } from "@/store/cart";
import { C, daysLeft, fmtDate, money } from "@/theme";

interface Med { id: string; name: string; generic_name: string; composition: string; strength: string; dosage_form: string; schedule: string; mrp: number; gst_rate: number; hsn_code: string; barcode: string; rack_location: string; manufacturer_label: string | null; category_label: string | null; min_stock: number; cold_storage: boolean }
interface Batch { id: string; batch_no: string; expiry_date: string; qty: number; mrp: number; status: string; quarantine_qty: number }

export default function MedicineDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { branchId, can } = useAuth();
  const add = useCart((s) => s.add);
  const med = useQuery({ queryKey: ["med", id], queryFn: async () => (await api.get<Med>(`/medicines/${id}/`)).data });
  const batches = useQuery({ queryKey: ["med-batches", id, branchId], queryFn: async () => (await api.get<{ results: Batch[] }>("/batches/", { params: { medicine: id, view: "instock", page_size: 50 } })).data.results });
  if (med.isLoading) return <Loading />;
  if (med.isError || !med.data) return <ErrorBox text={errorMessage(med.error)} onRetry={() => med.refetch()} />;
  const m = med.data;
  const total = (batches.data ?? []).filter((b) => b.status === "active" && daysLeft(b.expiry_date) >= 0).reduce((s, b) => s + b.qty, 0);
  const sellAdd = async () => {
    const { data } = await api.get<{ results: PMed[] }>("/pos/search/", { params: { q: m.barcode || m.name } });
    const found = data.results.find((r) => r.id === m.id);
    if (found && add(found)) router.push("/sale/new");
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={{ flex: 1, fontSize: 22, fontWeight: "800", color: C.navy }}>{m.name} {m.strength}</Text>{m.schedule !== "none" && <Badge text={`Sch ${m.schedule}`} tone={m.schedule === "H" ? "amber" : "red"} />}</View>
        <Text style={{ color: C.muted }}>{m.generic_name || m.composition}</Text>
        <Text style={{ fontSize: 24, fontWeight: "800", marginTop: 4 }}>{money(m.mrp)} <Text style={{ fontSize: 12, color: C.muted, fontWeight: "400" }}>incl. {m.gst_rate}% GST</Text></Text>
        <Text style={{ fontWeight: "700", color: total > m.min_stock ? C.emerald : total > 0 ? C.amber : C.red }}>{total} in stock{total <= m.min_stock ? ` (min ${m.min_stock})` : ""}</Text>
      </Card>
      <Card style={{ gap: 8 }}>
        {[["Form", m.dosage_form], ["Category", m.category_label], ["Manufacturer", m.manufacturer_label], ["HSN", m.hsn_code], ["Barcode", m.barcode], ["Rack", m.rack_location], ["Cold storage", m.cold_storage ? "Required" : "No"]].map(([k, v]) => <View key={String(k)} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: C.muted }}>{k}</Text><Text style={{ fontWeight: "600" }}>{v || "—"}</Text></View>)}
      </Card>
      <Text style={{ fontWeight: "800", color: C.navy, fontSize: 16 }}>Batches</Text>
      {batches.isLoading ? <Loading /> : (batches.data ?? []).map((b) => { const d = daysLeft(b.expiry_date); return (
        <Card key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View><Text style={{ fontWeight: "700" }}>Batch {b.batch_no}</Text><Text style={{ color: C.muted, fontSize: 12 }}>Exp {fmtDate(b.expiry_date)} · MRP {money(b.mrp)}</Text></View>
          <View style={{ alignItems: "flex-end", gap: 4 }}><Text style={{ fontSize: 18, fontWeight: "800" }}>{b.qty}</Text><Badge text={d < 0 ? "Expired" : d <= 30 ? `${d}d left` : d <= 90 ? `${d}d left` : "OK"} tone={d < 0 || d <= 30 ? "red" : d <= 90 ? "amber" : "green"} /></View>
        </Card>); })}
      {!batches.isLoading && !batches.data?.length && <Text style={{ color: C.muted }}>No stock at this branch.</Text>}
      {can("pos", "create") && <Btn title="Add to sale" icon="cart" disabled={total <= 0} onPress={sellAdd} />}
    </ScrollView>
  );
}
