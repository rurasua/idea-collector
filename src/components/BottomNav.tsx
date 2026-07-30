// SPEC-014 redux - BottomNav.
// 4 items: Home, Projects, Importar, Settings.
// Importar dispara el file picker (igual que el fab Upload anterior).
// Projects de momento apunta a /home (misma pantalla).

import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Folder, Upload, Settings as Cog } from 'lucide-react-native';

export type BottomNavItem = 'home' | 'projects' | 'import' | 'settings';

interface BottomNavProps {
  active: BottomNavItem;
  onChange: (item: BottomNavItem) => void;
  onImport?: () => void;
  onHome?: () => void;
  onSettings?: () => void;
  onProjects?: () => void;
}

const ACTIVE_COLOR = '#0A84FF';
const INACTIVE_COLOR = '#9A9AA8';

export function BottomNav({ active, onChange, onImport, onHome, onSettings, onProjects }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const items: Array<{ id: BottomNavItem; label: string; icon: any; onPress?: () => void }> = [
    { id: 'home', label: 'Home', icon: Home, onPress: onHome },
    { id: 'projects', label: 'Projects', icon: Folder, onPress: onProjects },
    { id: 'import', label: 'Importar', icon: Upload, onPress: onImport },
    { id: 'settings', label: 'Settings', icon: Cog, onPress: onSettings },
  ];

  return (
    <View
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#0F1115',
        borderTopWidth: 1,
        borderTopColor: '#1A1D24',
        // paddingBottom respeta la barra de gestos del sistema
        // (en Android tipicamente 0-24px segun el modelo).
        paddingBottom: Math.max(insets.bottom, 0),
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          paddingVertical: 8,
          paddingTop: 10,
        }}
      >
        {items.map((item) => {
          const isActive = item.id === active;
          const Icon = item.icon;
          const color = isActive ? ACTIVE_COLOR : INACTIVE_COLOR;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                onChange(item.id);
                item.onPress?.();
              }}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 4,
              }}
            >
              <Icon size={22} color={color} strokeWidth={isActive ? 2.2 : 1.8} />
              <Text style={{ color, fontSize: 11, marginTop: 4, fontWeight: isActive ? '700' : '500' }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
