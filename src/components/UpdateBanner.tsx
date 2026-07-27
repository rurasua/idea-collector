// SPEC-011 - Banner de actualizacion.
// Aparece arriba del Home cuando checkForUpdate() devuelve un UpdateInfo.

import { View, Text, Pressable, Linking } from 'react-native';
import type { UpdateInfo } from '@/services/update-checker';
import { dismissUpdate } from '@/services/update-checker';

interface UpdateBannerProps {
  info: UpdateInfo;
  onDismiss: () => void;
}

export function UpdateBanner({ info, onDismiss }: UpdateBannerProps) {
  return (
    <View
      style={{
        backgroundColor: '#FFD60A',
        marginHorizontal: 16,
        marginTop: 8,
        marginBottom: 8,
        padding: 12,
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 18 }}>✨</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#0F1115', fontSize: 13, fontWeight: '700' }}>
          Nueva version v{info.latestVersion} disponible
        </Text>
        <Text style={{ color: '#0F1115', fontSize: 11, marginTop: 2 }}>
          v{info.currentVersion} → v{info.latestVersion}
        </Text>
      </View>
      <Pressable
        onPress={() => Linking.openURL(info.releaseUrl)}
        style={{
          backgroundColor: '#0F1115',
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 6,
        }}
      >
        <Text style={{ color: '#FFD60A', fontSize: 12, fontWeight: '700' }}>Ver</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await dismissUpdate();
          onDismiss();
        }}
        style={{
          paddingVertical: 8,
          paddingHorizontal: 10,
        }}
      >
        <Text style={{ color: '#0F1115', fontSize: 12, fontWeight: '600' }}>Mas tarde</Text>
      </Pressable>
    </View>
  );
}