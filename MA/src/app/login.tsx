import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { Btn, Input } from "@/components/ui";
import { API_URL, errorMessage } from "@/lib/api";
import { useAuth, type Me } from "@/store/auth";
import { C } from "@/theme";

export default function Login() {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const setSession = useAuth((s) => s.setSession);
  async function submit() {
    setErr("");
    if (!u || !p) return setErr("Enter username and password");
    setLoading(true);
    try {
      const { data } = await axios.post<{ access: string; refresh: string; user: Me }>(`${API_URL}/auth/login/`, { username: u.trim(), password: p }, { timeout: 20000 });
      if (data.user.is_superuser && !data.user.business_name) throw new Error("Super admin accounts use the web console.");
      await setSession({ access: data.access, refresh: data.refresh, user: data.user });
    } catch (e) {
      setErr((e as Error).message?.startsWith("Super") ? (e as Error).message : errorMessage(e));
    } finally {
      setLoading(false);
    }
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.navy }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }} keyboardShouldPersistTaps="handled">
        <View style={{ padding: 28, paddingTop: 90 }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: C.emerald, alignItems: "center", justifyContent: "center" }}><Ionicons name="medkit" size={30} color="#fff" /></View>
          <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", marginTop: 16 }}>NIRGHOS</Text>
          <Text style={{ color: "#7DD3B0", fontWeight: "700", letterSpacing: 1 }}>MEDICAL SHOP ERP</Text>
          <Text style={{ color: "#CBD5E1", marginTop: 8 }}>Smart pharmacy management for a healthier tomorrow.</Text>
        </View>
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 14 }}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: C.navy }}>Welcome back</Text>
          <Input icon="person-outline" placeholder="Username or email" autoCapitalize="none" autoCorrect={false} value={u} onChangeText={setU} />
          <Input icon="lock-closed-outline" placeholder="Password" secureTextEntry={!show} value={p} onChangeText={setP} onSubmitEditing={submit} />
          <Text onPress={() => setShow((x) => !x)} style={{ color: C.emerald, fontWeight: "600" }}>{show ? "Hide" : "Show"} password</Text>
          {err ? <Text style={{ color: C.red, backgroundColor: C.redSoft, padding: 10, borderRadius: 10 }}>{err}</Text> : null}
          <Btn title="Sign in" onPress={submit} loading={loading} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
