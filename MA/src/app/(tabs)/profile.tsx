import { useRouter } from "expo-router";
import { Alert, ScrollView, Text, View } from "react-native";
import { Btn, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { C } from "@/theme";

export default function Profile() {
  const { user, refresh, logout, branchId } = useAuth();
  const router = useRouter();
  const branch = user?.branches.find((b) => b.id === branchId)?.name ?? user?.branch_name ?? "All branches";
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card style={{ alignItems: "center", gap: 6 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.navy, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 26, fontWeight: "800" }}>{(user?.first_name?.[0] ?? user?.username?.[0] ?? "?").toUpperCase()}</Text></View>
        <Text style={{ fontSize: 20, fontWeight: "800", color: C.navy }}>{user?.first_name} {user?.last_name}</Text>
        <Text style={{ color: C.muted }}>@{user?.username} · {user?.role_name}</Text>
      </Card>
      <Card style={{ gap: 10 }}>
        {[["Business", user?.business_name], ["Branch", branch]].map(([k, v]) => <View key={String(k)} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: C.muted }}>{k}</Text><Text style={{ fontWeight: "600" }}>{v || "—"}</Text></View>)}
      </Card>
      <Btn title="Expiry alerts" variant="secondary" icon="calendar-outline" onPress={() => router.push("/expiry")} />
      <Btn title="Log out" variant="danger" icon="log-out-outline" onPress={() => Alert.alert("Log out", "Sign out of this device?", [{ text: "Cancel", style: "cancel" }, { text: "Log out", style: "destructive", onPress: async () => { try { await api.post("/auth/logout/", { refresh }); } catch { /* offline */ } await logout(); } }])} />
      <Text style={{ textAlign: "center", color: C.muted, fontSize: 12 }}>Nirghos Medical ERP · v1.0.0</Text>
    </ScrollView>
  );
}
