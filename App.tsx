import React, { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold
} from "@expo-google-fonts/nunito";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold
} from "@expo-google-fonts/inter";

import { ThemeProvider, lightTheme } from "@theme/index";
import { AppNavigator } from "@app/navigation";
import { ContentValidationBanner } from "@components/ContentValidationBanner";
import { initializeContent } from "@lib/contentLoader";
import { usePuppySync } from "@hooks/usePuppySync";

const SyncEffects: React.FC = () => {
  usePuppySync();
  return null;
};

const App: React.FC = () => {
  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold
  });

  useEffect(() => {
    // Initialize content asynchronously
    initializeContent().catch((error) => {
      console.error("Failed to initialize content:", error);
    });
  }, []);

  if (!fontsLoaded) {
    return (
      <GestureHandlerRootView style={[styles.loader, { backgroundColor: lightTheme.colors.background }]}>
        <ActivityIndicator size="large" color={lightTheme.colors.accent} />
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <ThemeProvider>
        <SafeAreaProvider>
          <View style={styles.container}>
            <ContentValidationBanner />
            <SyncEffects />
            <AppNavigator />
          </View>
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center"
  }
});

export default App;
