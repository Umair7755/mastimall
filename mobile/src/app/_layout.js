import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Fredoka_500Medium } from "@expo-google-fonts/fredoka/500Medium";
import { Fredoka_600SemiBold } from "@expo-google-fonts/fredoka/600SemiBold";
import { Fredoka_700Bold } from "@expo-google-fonts/fredoka/700Bold";
import { Nunito_500Medium } from "@expo-google-fonts/nunito/500Medium";
import { Nunito_600SemiBold } from "@expo-google-fonts/nunito/600SemiBold";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { WishlistSync } from "../components/WishlistSync";

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 60 * 1000 } },
});

function AppStack() {
  const { c, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <WishlistSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas }, animation: "slide_from_right" }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[slug]" />
        <Stack.Screen name="products" />
        <Stack.Screen name="search" options={{ animation: "fade" }} />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="order-placed" options={{ animation: "fade_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="sign-in" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="track" />
        <Stack.Screen name="order/[orderNumber]" />
        <Stack.Screen name="account/profile" />
        <Stack.Screen name="account/orders" />
        <Stack.Screen name="play/index" />
        <Stack.Screen name="play/[game]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="department/[slug]" />
        <Stack.Screen name="reviews/index" />
        <Stack.Screen name="reviews/write" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="pages/[slug]" />
        <Stack.Screen name="help" />
        <Stack.Screen name="support" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AppStack />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
