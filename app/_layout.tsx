import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '../global.css';

import { useIdeasStore } from '@/store/ideas';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { initDatabase } from '@/db/init';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const load = useIdeasStore((s) => s.load);

  useEffect(() => {
    (async () => {
      try {
        await initDatabase();
        await load();
        setReady(true);
      } catch (err) {
        // Si SQLite falla (binding nativo no disponible en este build),
        // permitimos entrar igual: la UI funciona, solo no persisten ideas.
        console.warn('DB init failed (continuará sin persistencia):', String(err));
        setReady(true);
      }
    })();
  }, [load]);

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F1115' }}>
        <ActivityIndicator color="#0A84FF" size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0F1115' }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          initialRouteName="(main)/home"
          screenOptions={{
            headerStyle: { backgroundColor: '#0F1115' },
            headerTintColor: '#F5F5F7',
            contentStyle: { backgroundColor: '#0F1115' },
          }}
        >
          <Stack.Screen name="(main)/home" options={{ title: 'Idea Collector' }} />
          <Stack.Screen name="(main)/proyectos/[id]" options={{ title: 'Proyecto' }} />
          <Stack.Screen name="(main)/proyectos/[id]/ideas/[ideaId]" options={{ title: 'Idea' }} />
          <Stack.Screen name="(main)/prompt" options={{ title: 'Prompt maestro' }} />
          <Stack.Screen name="(main)/settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="(main)/post-share" options={{ title: 'Guardar idea' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}