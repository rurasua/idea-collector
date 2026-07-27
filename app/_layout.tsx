import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReceiveSharingIntent from 'react-native-receive-sharing-intent';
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

  // SPEC-008: detectar si la app se abrio por Share Sheet y navegar a post-share.
  // El plugin nativo guarda el intent. Lo leemos al estar ready y navegamos.
  //
  // IMPORTANTE: el plugin v2.0.0 tiene un quirk:
  //   - clearReceivedFiles() setea isClear=true internamente.
  //   - getReceivedFiles() solo llama al callback si !isClear.
  // Por eso, si llamamos clear ANTES de get, el callback nunca dispara.
  // Solucion: llamar get primero, clear solo despues de procesar.
  useEffect(() => {
    if (!ready) return;
    console.log('[share] useEffect: app ready, checking for shared content...');
    ReceiveSharingIntent.getReceivedFiles(
      (files: any) => {
        console.log('[share] getReceivedFiles callback fired. files=', JSON.stringify(files));
        if (!files || files.length === 0) {
          console.log('[share] no files received, staying on home');
          return;
        }
        const f = files[0];
        console.log('[share] processing file:', JSON.stringify(f));
        const params: Record<string, string> = {};
        if (f.weblink || f.url) params.url = f.weblink || f.url;
        if (f.text) params.text = f.text;
        if (f.message) params.message = f.message;
        console.log('[share] navigating to post-share with params:', JSON.stringify(params));
        if (Object.keys(params).length > 0) {
          // Limpiar DESPUES de leer (no antes).
          ReceiveSharingIntent.clearReceivedFiles();
          router.replace({ pathname: '/(main)/post-share' as any, params });
        } else {
          console.warn('[share] no URL/text/message in shared file, ignoring');
        }
      },
      (err: any) => {
        console.warn('[share] getReceivedFiles error:', String(err));
      },
      'text/*',
    );
  }, [ready]);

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