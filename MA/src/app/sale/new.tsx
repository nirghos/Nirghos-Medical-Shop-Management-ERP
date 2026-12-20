import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, FlatList, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Badge, Btn, Card, Empty, Input } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { lineRate, useCart, type PMed } from "@/store/cart";
import { C, fmtDate, money } from "@/theme";

const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
type Mode = "cash" | "upi" | "card" | "credit";

export default function NewSale() {
  const router = useRouter();
  const qc = useQueryClient();
  const { lines, add, setQty, remove, customer, setCustomer, prescription, setPrescription, clear, total } = useCart();
  const can = useAuth((s) => s.can);
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [mode, setMode] = useState<Mode>("cash");
  const [custQ, setCustQ] = useState("");
  const [key, setKey] = useState(uid());
  const [done, setDone] = useState<{ invoice_no: string; total: number } | null>(null);
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 250); return () => clearTimeout(t); }, [q]);

  const search = useQuery({ queryKey: ["m-search", dq], enabled: dq.length >= 2, queryFn: async () => (await api.get<{ results: PMed[] }>("/pos/search/", { params: { q: dq } })).data.results });
  const custs = useQuery({ queryKey: ["m-cust", custQ], enabled: custQ.length >= 2, queryFn: async () => (await api.get<{ results: { id: string; name: string; mobile: string }[] }>("/customers/", { params: { search: custQ, page_size: 5 } })).data.results });
  const needsRx = lines.some((l) => l.med.restricted);
  const rx = useQuery({ queryKey: ["m-rx", customer?.id], enabled: needsRx, queryFn: async () => (await api.get<{ results: { id: string; number: string; patient_name: string; prescription_date: string }[] }>("/prescriptions/", { params: { status: "verified", customer: customer?.id, page_size: 20 } })).data.results });

  const pay = useMutation({
    mutationFn: async () => (await api.post<{ invoice_no: string; total: number }>("/pos/checkout/", {
      items: lines.map((l) => ({ medicine: l.med.id, qty: l.qty, batch: l.batch || undefined })), customer: customer?.id, prescription: needsRx ? prescription || undefined : undefined,
      payments: mode === "credit" ? [{ mode: "credit", amount: 0 }] : [{ mode, amount: total() }], idempotency_key: key,
    })).data,
    onSuccess: (inv) => { setDone(inv); clear(); setKey(uid()); qc.invalidateQueries(); },
    onError: (e) => Alert.alert("Could not complete the bill", errorMessage(e)),
  });

  if (done) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 }}>
      <Ionicons name="checkmark-circle" size={72} color={C.emerald} />
      <Text style={{ fontSize: 22, fontWeight: "800", color: C.navy }}>Bill saved</Text>
      <Text style={{ color: C.muted }}>{done.invoice_no} · {money(done.total, true)}</Text>
      <Btn title="Share on WhatsApp" icon="logo-whatsapp" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`Invoice ${done.invoice_no}\nTotal: ${money(done.total, true)}\nThank you for shopping with us!`)}`)} />
      <Btn title="New sale" variant="secondary" onPress={() => setDone(null)} />
      <Btn title="Done" variant="secondary" onPress={() => router.back()} />
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Input icon="search" placeholder="Search medicine to add…" value={q} onChangeText={setQ} autoCorrect={false} />
        {dq.length >= 2 && (search.data ?? []).slice(0, 5).map((m) => (
          <Pressable key={m.id} onPress={() => { if (!add(m)) Alert.alert("Out of stock", `${m.name} has no sellable stock.`); setQ(""); }} style={{ backgroundColor: "#fff", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border, flexDirection: "row", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: "700" }}>{m.name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{m.available} in stock · {m.batches[0] ? `Exp ${fmtDate(m.batches[0].expiry_date)}` : ""}</Text></View>
            <View style={{ alignItems: "flex-end", gap: 4 }}><Text style={{ fontWeight: "800" }}>{money(m.batches[0]?.rate ?? m.mrp)}</Text>{m.schedule !== "none" && <Badge text={`Sch ${m.schedule}`} tone="amber" />}</View>
          </Pressable>
        ))}

        {!lines.length ? <Empty icon="cart-outline" text="Search or scan medicines to build the bill." /> : lines.map((l) => (
          <Card key={l.med.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: "700", color: C.text }}>{l.med.name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{money(lineRate(l))} each · FEFO batch</Text></View>
              <Text style={{ fontWeight: "800", color: C.navy }}>{money(l.qty * lineRate(l), true)}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Pressable onPress={() => (l.qty <= 1 ? remove(l.med.id) : setQty(l.med.id, l.qty - 1))} accessibilityLabel="Decrease quantity" style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}><Ionicons name={l.qty <= 1 ? "trash-outline" : "remove"} size={20} color={l.qty <= 1 ? C.red : C.navy} /></Pressable>
              <Text style={{ minWidth: 36, textAlign: "center", fontSize: 18, fontWeight: "800" }}>{l.qty}</Text>
              <Pressable onPress={() => setQty(l.med.id, l.qty + 1)} accessibilityLabel="Increase quantity" style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}><Ionicons name="add" size={20} color={C.navy} /></Pressable>
              {l.med.restricted && <Badge text="Rx needed" tone="amber" />}
            </View>
          </Card>
        ))}

        {lines.length > 0 && (
          <>
            <Card style={{ gap: 8 }}>
              <Text style={{ fontWeight: "800", color: C.navy }}>Customer</Text>
              {customer ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ fontWeight: "600" }}>{customer.name}</Text><Text onPress={() => { setCustomer(null); setPrescription(""); }} style={{ color: C.red }}>Remove</Text></View> : (
                <>
                  <Input icon="person-outline" placeholder="Search customer (optional)" value={custQ} onChangeText={setCustQ} />
                  {(custs.data ?? []).map((c) => <Pressable key={c.id} onPress={() => { setCustomer({ id: c.id, name: c.name }); setCustQ(""); }} style={{ paddingVertical: 8 }}><Text>{c.name} <Text style={{ color: C.muted }}>{c.mobile}</Text></Text></Pressable>)}
                </>
              )}
            </Card>
            {needsRx && (
              <Card style={{ gap: 8, backgroundColor: C.amberSoft, borderColor: "#FCD34D" }}>
                <Text style={{ fontWeight: "800", color: "#92400E" }}>Prescription required (Schedule H / H1 / X)</Text>
                {(rx.data ?? []).map((r) => <Pressable key={r.id} onPress={() => setPrescription(r.id)} style={{ padding: 10, borderRadius: 10, backgroundColor: prescription === r.id ? "#fff" : "transparent", borderWidth: 1, borderColor: prescription === r.id ? C.emerald : "transparent" }}><Text style={{ fontWeight: "600" }}>{r.number} · {r.patient_name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{fmtDate(r.prescription_date)}</Text></Pressable>)}
                {rx.data?.length === 0 && <Text style={{ color: "#92400E", fontSize: 12 }}>No verified prescription found. A pharmacist must add and verify one first (web → Prescriptions).</Text>}
              </Card>
            )}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["cash", "upi", "card", "credit"] as Mode[]).map((m) => <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: mode === m ? C.emeraldSoft : "#fff", borderWidth: 1, borderColor: mode === m ? C.emerald : C.border }}><Text style={{ fontWeight: "700", color: mode === m ? C.emerald : C.navy }}>{m.toUpperCase()}</Text></Pressable>)}
            </View>
          </>
        )}
      </ScrollView>
      {lines.length > 0 && can("pos", "create") && (
        <View style={{ padding: 16, backgroundColor: "#fff", borderTopWidth: 1, borderColor: C.border, gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: C.muted }}>Total (incl. GST)</Text><Text style={{ fontSize: 22, fontWeight: "800", color: C.navy }}>{money(total(), true)}</Text></View>
          <Btn title={`Charge ${money(total(), true)}`} loading={pay.isPending} disabled={needsRx && !prescription} onPress={() => pay.mutate()} />
        </View>
      )}
    </View>
  );
}
