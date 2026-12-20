import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/store/auth";
import { C } from "@/theme";

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15000 } } }));
  const { ready, access, load } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!ready) return;
    const inAuth = segments[0] === "login";
    if (!access && !inAuth) router.replace("/login");
    else if (access && inAuth) router.replace("/");
  }, [ready, access, segments, router]);
  if (!ready) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: C.bg }}><ActivityIndicator color={C.emerald} size="large" /></View>;
  return (
    <QueryClientProvider client={client}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.navy, headerShadowVisible: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="medicine/[id]" options={{ title: "Medicine" }} />
        <Stack.Screen name="sale/new" options={{ title: "New sale" }} />
        <Stack.Screen name="expiry" options={{ title: "Expiry alerts" }} />
      </Stack>
    </QueryClientProvider>
  );
}
