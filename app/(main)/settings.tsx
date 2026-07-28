// SPEC-010 - Pantalla Settings.
// 4 tabs: API Keys, Activo, Storage, Acerca de.
// Acceso desde ⚙️ en el header de Home.

import { View, Text, ScrollView, TextInput, Pressable, Alert, Linking } from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useSettingsStore, MODELOS_POR_PROVEEDOR } from '@/store/settings';
import { PROVEEDORES, testConnection, type Proveedor, type TestResult } from '@/services/llm';
import { getDatabaseSize, exportAllAsJson } from '@/db/client';
import { CenteredModal } from '@/components/CenteredModal';
import { APP_VERSION } from '@/constants/version';

type Tab = 'keys' | 'activo' | 'storage' | 'acerca';

export default function SettingsScreen() {
  const [tab, setTab] = useState<Tab>('keys');
  const settings = useSettingsStore();
  const [dbSize, setDbSize] = useState<number>(0);
  const [proyectosCount, setProyectosCount] = useState<number>(0);
  const [ideasCount, setIdeasCount] = useState<number>(0);
  const [showAviso, setShowAviso] = useState(false);

  useEffect(() => {
    settings.load();
    refreshStorage();
  }, []);

  async function refreshStorage() {
    const size = await getDatabaseSize();
    setDbSize(size);
    // Conteos: import dinamico para no romper store en HMR.
    const [proyectos, ideas] = await Promise.all([
      import('@/db/client').then((m) => m.listProyectos()),
      import('@/db/client').then((m) => m.listIdeas()),
    ]);
    setProyectosCount(proyectos.length);
    setIdeasCount(ideas.length);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0F1115' }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Tabs */}
        <View style={{ flexDirection: 'row', marginBottom: 20, gap: 6 }}>
          <TabButton label="API Keys" active={tab === 'keys'} onPress={() => setTab('keys')} />
          <TabButton label="Activo" active={tab === 'activo'} onPress={() => setTab('activo')} />
          <TabButton label="Storage" active={tab === 'storage'} onPress={() => setTab('storage')} />
          <TabButton label="Acerca" active={tab === 'acerca'} onPress={() => setTab('acerca')} />
        </View>

        {tab === 'keys' && <TabKeys />}
        {tab === 'activo' && <TabActivo />}
        {tab === 'storage' && <TabStorage dbSize={dbSize} proyectos={proyectosCount} ideas={ideasCount} onRefresh={refreshStorage} />}
        {tab === 'acerca' && <TabAcerca onShowAviso={() => setShowAviso(true)} />}
      </ScrollView>

      <CenteredModal visible={showAviso} title="Aviso de Privacidad" onClose={() => setShowAviso(false)}>
        <ScrollView style={{ maxHeight: 480 }}>
          <Text style={{ color: '#F5F5F7', fontSize: 14, lineHeight: 20 }}>
            <Text style={{ fontWeight: '700' }}>Responsable:{'\n'}</Text>
            Rubén Ramírez, desarrollador de Idea Collector.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Datos recabados:{'\n'}</Text>
            Las ideas, proyectos y referencias que capturás se guardan localmente en tu dispositivo.
            Las API keys que configures se cifran en el Keychain/Keystore del sistema. No se envía
            ningún dato a servidores externos excepto cuando vos explícitamente tocás
            "Generar con LLM".{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Finalidades:{'\n'}</Text>
            Funcionamiento de la app: persistencia local, generación de prompts, llamadas a LLM
            que vos configures.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Transferencias:{'\n'}</Text>
            Ninguna. Los datos no salen del dispositivo salvo cuando vos los envías a un LLM
            externo (OpenAI, Anthropic, etc.) usando una API key tuya.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Retención:{'\n'}</Text>
            Mientras la app esté instalada. Al desinstalar, todos los datos se borran.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>Derechos ARCO:{'\n'}</Text>
            Acceso, Rectificación, Cancelación, Oposición. Contacto: el email que uses para
            tu cuenta de GitHub (este proyecto es open source).{'\n\n'}
            <Text style={{ fontWeight: '700', color: '#A0A0A8', fontSize: 12 }}>
              Marco legal: Ley Federal de Protección de Datos Personales en Posesión de los
              Particulares (LFPDPPP, México).
            </Text>
          </Text>
        </ScrollView>
      </CenteredModal>
    </View>
  );
}

// ============================================================
// Subcomponentes
// ============================================================

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        backgroundColor: active ? '#0A84FF' : '#252932',
        borderRadius: 8,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: '#F5F5F7', fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function TabKeys() {
  return (
    <View>
      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        API KEYS (CIFRADAS EN KEYCHAIN)
      </Text>
      {PROVEEDORES.map((p) => (
        <ApiKeyRow key={p.id} proveedor={p.id} nombre={p.nombre} defaultModel={p.defaultModel} />
      ))}
    </View>
  );
}

function ApiKeyRow({ proveedor, nombre, defaultModel }: { proveedor: Proveedor; nombre: string; defaultModel: string }) {
  const apiKey = useSettingsStore((s) => s.apiKeys[proveedor]);
  const saveKey = useSettingsStore((s) => s.saveKey);
  const clearKey = useSettingsStore((s) => s.clearKey);
  const [input, setInput] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const hasKey = !!apiKey;

  return (
    <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 14, marginBottom: 10 }}>
      <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '700' }}>{nombre}</Text>
      <Text style={{ color: '#6B6B73', fontSize: 11, marginBottom: 8 }}>default: {defaultModel}</Text>

      {hasKey && !input ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: '#30D158', fontSize: 12, fontWeight: '700' }}>✓ Key configurada</Text>
          <Pressable onPress={() => setInput('')} style={{ marginLeft: 'auto', padding: 6 }}>
            <Text style={{ color: '#0A84FF', fontSize: 12 }}>Cambiar</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="sk-..."
            placeholderTextColor="#6B6B73"
            secureTextEntry={!showInput}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              flex: 1,
              backgroundColor: '#0F1115',
              color: '#F5F5F7',
              paddingVertical: 8,
              paddingHorizontal: 10,
              borderRadius: 6,
              fontSize: 13,
            }}
          />
          <Pressable onPress={() => setShowInput(!showInput)} style={{ padding: 8 }}>
            <Text style={{ color: '#A0A0A8', fontSize: 16 }}>{showInput ? '🙈' : '👁️'}</Text>
          </Pressable>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {(!hasKey || input) && (
          <Pressable
            onPress={async () => {
              if (!input.trim()) return;
              await saveKey(proveedor, input.trim());
              setInput('');
            }}
            style={{ backgroundColor: '#0A84FF', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6 }}
          >
            <Text style={{ color: '#F5F5F7', fontSize: 12, fontWeight: '700' }}>Guardar</Text>
          </Pressable>
        )}
        {hasKey && (
          <>
            <Pressable
              onPress={async () => {
                setTesting(true);
                setTestResult(null);
                const r = await testConnection(proveedor, apiKey!);
                setTestResult(r);
                setTesting(false);
              }}
              disabled={testing}
              style={{ backgroundColor: '#252932', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6, opacity: testing ? 0.5 : 1 }}
            >
              <Text style={{ color: '#F5F5F7', fontSize: 12, fontWeight: '700' }}>
                {testing ? 'Probando...' : 'Probar'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Alert.alert('Limpiar API key', `¿Borrar la key de ${nombre}?`, [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Borrar', style: 'destructive', onPress: () => clearKey(proveedor),
                  },
                ]);
              }}
              style={{
                backgroundColor: '#1A1D24', borderColor: '#FF453A', borderWidth: 1,
                paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6,
              }}
            >
              <Text style={{ color: '#FF453A', fontSize: 12, fontWeight: '700' }}>Limpiar</Text>
            </Pressable>
          </>
        )}
      </View>

      {testResult && (
        <Text
          style={{
            color: testResult.ok ? '#30D158' : '#FF453A',
            fontSize: 12, marginTop: 8, fontWeight: '600',
          }}
        >
          {testResult.ok ? '✓' : '✗'} {testResult.message}
        </Text>
      )}
    </View>
  );
}

function TabActivo() {
  const providerActivo = useSettingsStore((s) => s.providerActivo);
  const modeloActivo = useSettingsStore((s) => s.modeloActivo);
  const setProviderActivo = useSettingsStore((s) => s.setProviderActivo);
  const apiKeys = useSettingsStore((s) => s.apiKeys);

  const [showProvModal, setShowProvModal] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [pendingProv, setPendingProv] = useState<Proveedor>(providerActivo);

  const modelosDisponibles = MODELOS_POR_PROVEEDOR[pendingProv];

  function selectProveedor(p: Proveedor) {
    setPendingProv(p);
    const defaultModel = PROVEEDORES.find((x) => x.id === p)?.defaultModel ?? '';
    setProviderActivo(p, defaultModel);
    setShowProvModal(false);
  }

  return (
    <View>
      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        PROVEEDOR Y MODELO POR DEFECTO
      </Text>
      <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 16 }}>
        <Text style={{ color: '#A0A0A8', fontSize: 12, marginBottom: 6 }}>Proveedor activo</Text>
        <Pressable
          onPress={() => setShowProvModal(true)}
          style={{
            backgroundColor: '#0F1115', paddingVertical: 12, paddingHorizontal: 14,
            borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: '#F5F5F7', fontSize: 15, fontWeight: '600' }}>
            {PROVEEDORES.find((p) => p.id === providerActivo)?.nombre}
          </Text>
          <Text style={{ color: '#6B6B73' }}>▼</Text>
        </Pressable>

        <Text style={{ color: '#A0A0A8', fontSize: 12, marginTop: 16, marginBottom: 6 }}>Modelo</Text>
        <Pressable
          onPress={() => setShowModelModal(true)}
          style={{
            backgroundColor: '#0F1115', paddingVertical: 12, paddingHorizontal: 14,
            borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: '#F5F5F7', fontSize: 15, fontWeight: '600' }}>{modeloActivo}</Text>
          <Text style={{ color: '#6B6B73' }}>▼</Text>
        </Pressable>

        <View style={{
          marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#2C2F38',
        }}>
          <Text style={{ color: '#6B6B73', fontSize: 12 }}>
            Proveedor activo: {providerActivo} / {modeloActivo}
            {'\n'}Key configurada: {apiKeys[providerActivo] ? 'sí' : 'no (configurala en la tab API Keys)'}
          </Text>
        </View>
      </View>

      {/* Modal selector de proveedor */}
      <CenteredModal visible={showProvModal} title="Elegir proveedor" onClose={() => setShowProvModal(false)}>
        <ScrollView style={{ maxHeight: 360 }}>
          {PROVEEDORES.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => selectProveedor(p.id)}
              style={{
                paddingVertical: 14, paddingHorizontal: 12, borderRadius: 8, marginBottom: 4,
                backgroundColor: providerActivo === p.id ? '#0A84FF' : '#252932',
              }}
            >
              <Text style={{ color: '#F5F5F7', fontSize: 14, fontWeight: '600' }}>{p.nombre}</Text>
              <Text style={{ color: providerActivo === p.id ? '#F5F5F7' : '#A0A0A8', fontSize: 11 }}>
                {p.defaultModel}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </CenteredModal>

      {/* Modal selector de modelo */}
      <CenteredModal visible={showModelModal} title="Elegir modelo" onClose={() => setShowModelModal(false)}>
        <ScrollView style={{ maxHeight: 360 }}>
          {modelosDisponibles.map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setProviderActivo(providerActivo, m);
                setShowModelModal(false);
              }}
              style={{
                paddingVertical: 12, paddingHorizontal: 14, borderRadius: 6, marginBottom: 4,
                backgroundColor: modeloActivo === m ? '#0A84FF' : '#252932',
              }}
            >
              <Text style={{ color: '#F5F5F7', fontSize: 14 }}>{m}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </CenteredModal>
    </View>
  );
}

function TabStorage({ dbSize, proyectos, ideas, onRefresh }: { dbSize: number; proyectos: number; ideas: number; onRefresh: () => void }) {
  const sizeMB = (dbSize / 1024 / 1024).toFixed(2);
  return (
    <View>
      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        ALMACENAMIENTO LOCAL
      </Text>
      <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 16 }}>
        <Row label="Tamaño DB" value={`${sizeMB} MB`} />
        <Row label="Proyectos" value={String(proyectos)} />
        <Row label="Ideas" value={String(ideas)} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Pressable
          onPress={async () => {
            const snapshot = await exportAllAsJson();
            const json = JSON.stringify(snapshot, null, 2);
            await Clipboard.setStringAsync(json);
            Alert.alert('Exportado', `${snapshot.proyectos.length} proyectos y ${snapshot.ideas.length} ideas copiados al portapapeles. Pegá en un archivo .json para guardar.`);
          }}
          style={{ flex: 1, backgroundColor: '#0A84FF', paddingVertical: 12, borderRadius: 8, alignItems: 'center' }}
        >
          <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>Exportar DB</Text>
        </Pressable>
        <Pressable
          onPress={onRefresh}
          style={{ flex: 1, backgroundColor: '#252932', paddingVertical: 12, borderRadius: 8, alignItems: 'center' }}
        >
          <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>Refrescar</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TabAcerca({ onShowAviso }: { onShowAviso: () => void }) {
  return (
    <View>
      <Text style={{ color: '#6B6B73', fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 }}>
        ACERCA DE
      </Text>
      <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 16 }}>
        <Row label="App" value="Idea Collector" />
        <Row label="Version" value={APP_VERSION} />
        <Row label="Owner" value="Ruben Ramirez" />
        <Row label="Privacidad" value="100% local" />
        <Pressable
          onPress={() => Linking.openURL('https://github.com/rurasua/idea-collector')}
          style={{ marginTop: 14 }}
        >
          <Text style={{ color: '#0A84FF', fontSize: 13 }}>github.com/rurasua/idea-collector →</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={onShowAviso}
        style={{ marginTop: 16, backgroundColor: '#252932', paddingVertical: 14, borderRadius: 8, alignItems: 'center' }}
      >
        <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>Ver Aviso de Privacidad (LFPDPPP)</Text>
      </Pressable>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: '#A0A0A8', fontSize: 13 }}>{label}</Text>
      <Text style={{ color: '#F5F5F7', fontSize: 13, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}