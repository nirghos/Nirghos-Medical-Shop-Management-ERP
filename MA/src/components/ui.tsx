import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { C, R } from "@/theme";

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Btn({ title, onPress, loading, disabled, variant = "primary", icon, style }: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean; variant?: "primary" | "secondary" | "danger"; icon?: keyof typeof Ionicons.glyphMap; style?: ViewStyle }) {
  const bg = variant === "primary" ? C.emerald : variant === "danger" ? C.red : "#fff";
  const fg = variant === "secondary" ? C.navy : "#fff";
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderWidth: variant === "secondary" ? 1 : 0, borderColor: C.border }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon && <Ionicons name={icon} size={18} color={fg} />}<Text style={[s.btnText, { color: fg }]}>{title}</Text></>}
    </Pressable>
  );
}
export function Input(props: TextInputProps & { icon?: keyof typeof Ionicons.glyphMap }) {
  const { icon, style, ...rest } = props;
  return (
    <View style={s.inputWrap}>
      {icon && <Ionicons name={icon} size={18} color={C.muted} />}
      <TextInput placeholderTextColor="#94A3B8" style={[s.input, style]} {...rest} />
    </View>
  );
}
export function Badge({ text, tone = "slate" }: { text: string; tone?: "green" | "amber" | "red" | "slate" | "blue" }) {
  const m = { green: [C.emeraldSoft, "#065F46"], amber: [C.amberSoft, "#92400E"], red: [C.redSoft, "#991B1B"], slate: ["#F1F5F9", "#475569"], blue: [C.blueSoft, "#075985"] }[tone];
  return <View style={{ backgroundColor: m[0], borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: m[1], fontSize: 11, fontWeight: "700" }}>{text}</Text></View>;
}
export function Empty({ icon = "file-tray-outline", text }: { icon?: keyof typeof Ionicons.glyphMap; text: string }) {
  return <View style={{ alignItems: "center", padding: 40, gap: 8 }}><Ionicons name={icon} size={40} color="#CBD5E1" /><Text style={{ color: C.muted, textAlign: "center" }}>{text}</Text></View>;
}
export function Loading() { return <View style={{ padding: 40 }}><ActivityIndicator color={C.emerald} size="large" /></View>; }
export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return <View style={{ alignItems: "center", padding: 32, gap: 12 }}><Ionicons name="cloud-offline-outline" size={36} color={C.red} /><Text style={{ color: C.red, textAlign: "center" }}>{text}</Text>{onRetry && <Btn title="Retry" variant="secondary" onPress={onRetry} />}</View>;
}
export function OfflineBanner({ at }: { at?: string }) {
  return <View style={{ backgroundColor: C.amberSoft, padding: 8, borderRadius: 10, marginBottom: 10 }}><Text style={{ color: "#92400E", fontSize: 12 }}>Offline — showing data last synced {at ? new Date(at).toLocaleString("en-IN") : "earlier"}. Billing needs a connection.</Text></View>;
}
export function Stat({ label, value, hint, icon, color = C.emerald }: { label: string; value: string | number; hint?: string; icon: keyof typeof Ionicons.glyphMap; color?: string }) {
  return (
    <View style={[s.card, { flex: 1, minWidth: "46%", padding: 14 }]}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: C.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
        <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: color + "1A" }}><Ionicons name={icon} size={17} color={color} /></View></View>
      <Text style={{ color: C.navy, fontSize: 22, fontWeight: "800", marginTop: 4 }}>{value}</Text>
      {hint ? <Text style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>{hint}</Text> : null}
    </View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.border, padding: 14, shadowColor: "#142B4A", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  btn: { minHeight: 48, borderRadius: R.btn, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  btnText: { fontWeight: "700", fontSize: 15 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: C.border, borderRadius: R.input, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, fontSize: 15, color: C.text, paddingVertical: 10 },
});
