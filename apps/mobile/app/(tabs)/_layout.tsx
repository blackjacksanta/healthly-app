import { Tabs } from 'expo-router';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '700', color: colors.text, fontSize: 17 },
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.card,
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'PuenKhumKal', tabBarLabel: 'ภาพรวม' }} />
      <Tabs.Screen name="nutrition" options={{ title: 'แผนอาหาร', tabBarLabel: 'อาหาร' }} />
      <Tabs.Screen name="workout" options={{ title: 'โปรแกรมฝึก', tabBarLabel: 'ฝึกซ้อม' }} />
      <Tabs.Screen name="progress" options={{ title: 'ความก้าวหน้า', tabBarLabel: 'สถิติ' }} />
      <Tabs.Screen name="profile" options={{ title: 'โปรไฟล์', tabBarLabel: 'โปรไฟล์' }} />
    </Tabs>
  );
}
