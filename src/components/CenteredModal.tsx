// Modal centrado reutilizable para formularios.
// - Overlay semi-transparente sobre todo el contenido.
// - Card centrada vertical y horizontalmente.
// - KeyboardAvoidingView para que el formulario se vea cuando se abre el teclado.
// - Tap fuera del card cierra el modal (via onClose).

import { ReactNode, useEffect } from 'react';
import {
  Modal,
  Pressable,
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  ScrollView,
} from 'react-native';

interface CenteredModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function CenteredModal({ visible, title, onClose, children }: CenteredModalProps) {
  // Al cerrar, baja el teclado para que no quede un input con foco invisible.
  useEffect(() => {
    if (!visible) Keyboard.dismiss();
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.7)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ width: '100%', maxWidth: 480 }}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#1A1D24',
              borderRadius: 16,
              padding: 20,
              width: '100%',
              shadowColor: '#000',
              shadowOpacity: 0.5,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <Text style={{ color: '#F5F5F7', fontSize: 18, fontWeight: '700', flex: 1 }}>
                {title}
              </Text>
              <Pressable onPress={onClose} hitSlop={10} style={{ padding: 4 }}>
                <Text style={{ color: '#6B6B73', fontSize: 22, fontWeight: '700', lineHeight: 22 }}>
                  ×
                </Text>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}