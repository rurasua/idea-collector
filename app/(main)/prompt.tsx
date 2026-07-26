import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useState, useMemo, useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useIdeasStore } from '@/store/ideas';
import { useProyectosStore } from '@/store/proyectos';
import { generateMasterPrompt } from '@/services/prompt-generator';
import { generate, getActiveProveedor } from '@/services/llm';

export default function PromptScreen() {
  const params = useLocalSearchParams<{ proyectoId?: string }>();
  const proyectoId = params.proyectoId;

  const ideasAll = useIdeasStore((s) => s.ideas);
  const proyectos = useProyectosStore((s) => s.proyectos);
  const loadIdeas = useIdeasStore((s) => s.load);
  const loadProyectos = useProyectosStore((s) => s.load);

  // Ideas del proyecto actual. Si no llega proyectoId, usamos todas (compat legacy).
  const ideas = useMemo(
    () => proyectoId ? ideasAll.filter((i) => i.proyectoId === proyectoId) : ideasAll,
    [ideasAll, proyectoId],
  );
  const proyecto = useMemo(
    () => proyectoId ? proyectos.find((p) => p.id === proyectoId) : null,
    [proyectos, proyectoId],
  );

  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [loadingLLM, setLoadingLLM] = useState(false);
  const [activeProveedor, setActiveProveedor] = useState<string>('');

  const prompt = useMemo(() => generateMasterPrompt({ ideas, proyectoNombre: proyecto?.titulo }), [ideas, proyecto]);

  useEffect(() => {
    void loadIdeas();
    void loadProyectos();
    (async () => {
      const a = await getActiveProveedor();
      setActiveProveedor(`${a.proveedor} / ${a.modelo}`);
    })();
  }, []);

  const onCopy = async () => {
    await Clipboard.setStringAsync(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const onGenerate = async () => {
    setLoadingLLM(true);
    setOutput(null);
    try {
      const res = await generate(prompt, {
        systemPrompt: 'Devuelve solo el PRD parseado en markdown, sin conversación previa.',
      });
      setOutput(res.texto);
    } catch (err) {
      Alert.alert('Error al llamar LLM', String(err));
    } finally {
      setLoadingLLM(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ backgroundColor: '#0F1115', padding: 16, paddingBottom: 64 }}>
      <Text style={{ color: '#F5F5F7', fontSize: 20, fontWeight: '700', marginBottom: 4 }}>
        Prompt maestro
      </Text>
      {proyecto && (
        <Text style={{ color: '#0A84FF', fontSize: 14, marginBottom: 4 }}>
          Proyecto: {proyecto.titulo}
        </Text>
      )}
      <Text style={{ color: '#A0A0A8', fontSize: 14, marginBottom: 16 }}>
        {ideas.length} idea{ideas.length === 1 ? '' : 's'} consolidada{ideas.length === 1 ? '' : 's'}.
        Proveedor activo: <Text style={{ color: '#0A84FF' }}>{activeProveedor || 'cargando...'}</Text>
      </Text>

      <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <Text style={{ color: '#6B6B73', fontSize: 12, fontWeight: '600', marginBottom: 8 }}>
          PROMPT GENERADO
        </Text>
        <Text selectable style={{ color: '#F5F5F7', fontSize: 13, lineHeight: 18, fontFamily: 'Courier' }}>
          {prompt}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 24 }}>
        <Pressable
          onPress={onCopy}
          style={{ flex: 1, backgroundColor: '#0A84FF', borderRadius: 8, paddingVertical: 14, alignItems: 'center' }}
        >
          <Text style={{ color: '#F5F5F7', fontWeight: '700' }}>
            {copied ? '✓ Copiado' : 'Copiar al portapapeles'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onGenerate}
          disabled={loadingLLM}
          style={{
            flex: 1,
            backgroundColor: loadingLLM ? '#252932' : '#1A1D24',
            borderColor: '#0A84FF',
            borderWidth: 1,
            borderRadius: 8,
            paddingVertical: 14,
            alignItems: 'center',
          }}
        >
          {loadingLLM ? (
            <ActivityIndicator color="#0A84FF" />
          ) : (
            <Text style={{ color: '#0A84FF', fontWeight: '700' }}>Generar con LLM</Text>
          )}
        </Pressable>
      </View>

      {output && (
        <View style={{ backgroundColor: '#1A1D24', borderRadius: 12, padding: 16 }}>
          <Text style={{ color: '#6B6B73', fontSize: 12, fontWeight: '600', marginBottom: 8 }}>
            OUTPUT DEL LLM
          </Text>
          <Text selectable style={{ color: '#F5F5F7', fontSize: 14, lineHeight: 20 }}>
            {output}
          </Text>
        </View>
      )}

      <Pressable onPress={() => router.back()} style={{ marginTop: 24, alignItems: 'center' }}>
        <Text style={{ color: '#A0A0A8' }}>← Volver</Text>
      </Pressable>
    </ScrollView>
  );
}