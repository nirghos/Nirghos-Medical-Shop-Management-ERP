import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { C } from "@/theme";

const icon = (n: keyof typeof Ionicons.glyphMap, f: keyof typeof Ionicons.glyphMap) => ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => <Ionicons name={focused ? f : n} size={size} color={color as string} />;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.emerald, tabBarInactiveTintColor: C.muted, headerStyle: { backgroundColor: C.bg }, headerShadowVisible: false, headerTitleStyle: { color: C.navy, fontWeight: "800" }, tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 6, borderTopColor: C.border }, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen name="stock" options={{ title: "Stock", tabBarIcon: icon("cube-outline", "cube") }} />
      <Tabs.Screen name="scan" options={{ title: "Scan", tabBarIcon: icon("barcode-outline", "barcode") }} />
      <Tabs.Screen name="sales" options={{ title: "Sales", tabBarIcon: icon("receipt-outline", "receipt") }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("person-outline", "person") }} />
    </Tabs>
  );
}
