import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Badge, Card, ErrorBox, Loading, OfflineBanner, Stat } from "@/components/ui";
import { cachedGet, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { C, compact, daysLeft, fmtDate, money } from "@/theme";

interface Dash {
  today: { sales: number; invoices: number; profit: number; purchase: number };
  inventory: { total_medicines: number; low_stock: number; out_of_stock: number; near_expiry: number; expired: number; stock_value: number };
  supplier_due: number; customer_due: number;
  trend: { date: string; sales: number }[];
  alerts: { low_stock: { name: string; stock: number; min: number }[]; near_expiry: { name: string; batch: string; expiry: string; qty: number }[] };
  recent_sales: { invoice_no: string; customer: string; total: number; mode: string }[];
}

export default function Home() {
  const router = useRouter();
  const { user, can, branchId, setBranch } = useAuth();
  const q = useQuery({ queryKey: ["dash", branchId], queryFn: () => cachedGet<Dash>("/dashboard/"), enabled: can("dashboard") });
  const hour = new Date().getHours();
  const max = Math.max(1, ...(q.data?.data.trend.slice(-7).map((t) => Number(t.sales)) ?? [1]));
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={async () => { await q.refetch(); }} />}>
      <View style={{ backgroundColor: C.navy, borderRadius: 22, padding: 18, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(255,255,255,0.08)" }} />
        <View style={{ position: "absolute", right: 30, bottom: -60, width: 120, height: 120, borderRadius: 60, backgroundColor: "rgba(47,211,160,0.18)" }} />
        <Text style={{ color: "#A7F3D0", fontSize: 12 }}>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</Text>
        <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800", marginTop: 2 }}>{hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, {user?.first_name || user?.username} 👋</Text>
        {can("dashboard") && q.data && <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 10 }}>
          <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800" }}>{money(q.data.data.today.sales)}</Text>
          <Text style={{ color: "#CBD5E1", marginBottom: 5 }}>today · {q.data.data.today.invoices} bills</Text></View>}
        {user && user.branches.length > 1 && user.is_admin && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
            {user.branches.map((b) => <Pressable key={b.id} onPress={() => { setBranch(b.id); q.refetch(); }} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, marginRight: 8, backgroundColor: branchId === b.id ? C.emerald : "rgba(255,255,255,0.12)" }}><Text style={{ color: "#fff", fontWeight: "600", fontSize: 12 }}>{b.name}</Text></Pressable>)}
          </ScrollView>
        )}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
          {[["New sale", "cart", "/sale/new", true], ["Scan", "barcode", "/scan", false], ["Expiry", "calendar", "/expiry", false], ["Stock", "medkit", "/stock", false]].map(([label, ic, to, primary]) => (
            <Pressable key={String(label)} onPress={() => router.push(to as never)} style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 6, paddingVertical: 12, borderRadius: 14, backgroundColor: primary ? C.emerald : "rgba(255,255,255,0.12)", opacity: pressed ? 0.8 : 1 })} accessibilityRole="button" accessibilityLabel={String(label)}>
              <Ionicons name={ic as keyof typeof Ionicons.glyphMap} size={22} color="#fff" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#fff" }}>{String(label)}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {!can("dashboard") ? <Card><Text style={{ color: C.muted }}>Use the tabs below to bill, scan and check stock.</Text></Card> : q.isLoading ? <Loading /> : q.isError || !q.data ? <ErrorBox text={errorMessage(q.error)} onRetry={() => q.refetch()} /> : (
        <>
          {q.data.offline && <OfflineBanner at={q.data.syncedAt} />}
          {(() => { const d = q.data.data; return (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                <Stat label="Today's sales" value={money(d.today.sales)} hint={`${d.today.invoices} bills`} icon="cash-outline" color={C.navy} />
                <Stat label="Est. profit" value={money(d.today.profit)} icon="trending-up-outline" />
                <Stat label="Low stock" value={d.inventory.low_stock} hint={`${d.inventory.out_of_stock} out of stock`} icon="alert-circle-outline" color={C.amber} />
                <Stat label="Near expiry" value={d.inventory.near_expiry} hint={`${d.inventory.expired} expired`} icon="time-outline" color={C.red} />
                <Stat label="Stock value" value={compact(d.inventory.stock_value)} icon="cube-outline" color="#8B5CF6" />
                <Stat label="Supplier due" value={compact(d.supplier_due)} icon="wallet-outline" color={C.red} />
              </View>
              <Card>
                <Text style={{ fontWeight: "800", color: C.navy, marginBottom: 10 }}>Sales — last 7 days</Text>
                <View style={{ flexDirection: "row", alignItems: "flex-end", height: 110, gap: 8 }}>
                  {d.trend.slice(-7).map((t) => <View key={t.date} style={{ flex: 1, alignItems: "center", gap: 4 }}><View style={{ width: "100%", height: Math.max(4, (Number(t.sales) / max) * 90), backgroundColor: C.emerald, borderRadius: 6 }} /><Text style={{ fontSize: 10, color: C.muted }}>{new Date(t.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" })}</Text></View>)}
                </View>
              </Card>
              {d.alerts.near_expiry.length > 0 && <Card><Text style={{ fontWeight: "800", color: C.navy, marginBottom: 6 }}>Expiring soon</Text>
                {d.alerts.near_expiry.slice(0, 4).map((b) => <View key={b.batch + b.name} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}><View><Text style={{ fontWeight: "600", color: C.text }}>{b.name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>Batch {b.batch} · {b.qty} units</Text></View><Badge text={`${daysLeft(b.expiry)}d · ${fmtDate(b.expiry)}`} tone={daysLeft(b.expiry) <= 30 ? "red" : "amber"} /></View>)}</Card>}
              <Card><Text style={{ fontWeight: "800", color: C.navy, marginBottom: 6 }}>Recent sales</Text>
                {d.recent_sales.map((s) => <View key={s.invoice_no} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}><View><Text style={{ fontWeight: "600" }}>{s.invoice_no}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{s.customer} · {s.mode.toUpperCase()}</Text></View><Text style={{ fontWeight: "800", color: C.navy }}>{money(s.total)}</Text></View>)}
                {!d.recent_sales.length && <Text style={{ color: C.muted }}>No bills yet.</Text>}</Card>
            </>); })()}
        </>
      )}
    </ScrollView>
  );
}
