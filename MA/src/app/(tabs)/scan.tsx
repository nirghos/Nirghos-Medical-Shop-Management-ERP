import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Badge, Btn, Card } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCart, type PMed } from "@/store/cart";
import { C, daysLeft, fmtDate, money } from "@/theme";

export default function Scan() {
  const [perm, ask] = useCameraPermissions();
  const router = useRouter();
  const add = useCart((s) => s.add);
  const lines = useCart((s) => s.lines.length);
  const [med, setMed] = useState<PMed | null>(null);
  const [msg, setMsg] = useState("");
  const busy = useRef(false);

  async function onCode(code: string) {
    if (busy.current) return;
    busy.current = true;
    setMsg("");
    try {
      const { data } = await api.get<{ results: PMed[] }>("/pos/search/", { params: { q: code } });
      if (data.results.length) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); setMed(data.results[0]); }
      else { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); setMsg(`No medicine found for barcode ${code}`); setMed(null); }
    } catch (e) { setMsg(errorMessage(e)); }
    setTimeout(() => { busy.current = false; }, 1500);
  }

  if (!perm) return <View />;
  if (!perm.granted) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }}>
      <Ionicons name="camera-outline" size={48} color={C.muted} /><Text style={{ textAlign: "center", color: C.text }}>Camera access is needed to scan medicine barcodes.</Text><Btn title="Allow camera" onPress={ask} />
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 300, margin: 16, borderRadius: 20, overflow: "hidden", backgroundColor: "#000" }}>
        <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "code128", "code39", "qr"] }} onBarcodeScanned={({ data }) => onCode(data)} />
        <View pointerEvents="none" style={{ position: "absolute", left: 30, right: 30, top: 110, height: 80, borderWidth: 2, borderColor: C.emerald, borderRadius: 14 }} />
      </View>
      {msg ? <Text style={{ marginHorizontal: 16, color: C.red }}>{msg}</Text> : null}
      {med ? (
        <Card style={{ margin: 16, marginTop: 0, gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}><Text style={{ fontSize: 18, fontWeight: "800", color: C.navy }}>{med.name}</Text><Text style={{ color: C.muted }}>{med.generic_name}</Text></View>
            {med.schedule !== "none" && <Badge text={`Sch ${med.schedule}`} tone="amber" />}
          </View>
          <Text style={{ fontSize: 20, fontWeight: "800" }}>{money(med.batches[0]?.rate ?? med.mrp)} <Text style={{ fontSize: 12, color: C.muted, fontWeight: "400" }}>MRP {money(med.mrp)}</Text></Text>
          <Text style={{ color: med.available ? C.emerald : C.red, fontWeight: "700" }}>{med.available ? `${med.available} in stock` : "Out of stock"}</Text>
          {med.batches.slice(0, 3).map((b) => <View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: C.text }}>Batch {b.batch_no}</Text><Text style={{ color: daysLeft(b.expiry_date) <= 90 ? C.amber : C.muted }}>Exp {fmtDate(b.expiry_date)} · {b.qty}</Text></View>)}
          {med.restricted && <Text style={{ color: "#92400E", backgroundColor: C.amberSoft, padding: 8, borderRadius: 10, fontSize: 12 }}>Needs a verified prescription at billing.</Text>}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn title="Add to sale" icon="cart" disabled={!med.available} style={{ flex: 1 }} onPress={() => { add(med); setMed(null); }} />
            <Btn title="Details" variant="secondary" onPress={() => router.push(`/medicine/${med.id}`)} />
          </View>
        </Card>
      ) : <Text style={{ textAlign: "center", color: C.muted, marginTop: 8 }}>Point the camera at a medicine barcode</Text>}
      {lines > 0 && <View style={{ padding: 16 }}><Btn title={`Review sale (${lines} items)`} onPress={() => router.push("/sale/new")} /></View>}
    </View>
  );
}
