import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { colors, radius } from '@/theme';

export default function LoginScreen() {
  const { signInGuest, user } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  async function handleGuest() {
    setSubmitting(true);
    try {
      await signInGuest();
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'ไม่สามารถเริ่มโหมด Guest ได้');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSsoInfo(provider: 'apple' | 'google') {
    const label = provider === 'apple' ? 'Sign in with Apple' : 'Google Sign-In';
    const pkg =
      provider === 'apple'
        ? 'expo-apple-authentication'
        : '@react-native-google-signin/google-signin';
    Alert.alert(
      label,
      `ต้องสร้าง Development Build (EAS Build) และติดตั้ง ${pkg} พร้อมตั้งค่า Apple Developer / Google Cloud Client ID ก่อนเปิดใช้งานจริงบนเครื่อง iOS`,
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <View style={styles.logoDot} />
            <View style={styles.logoBowl} />
          </View>
          <Text style={styles.title}>PuenKhumKal</Text>
          <Text style={styles.subtitle}>
            เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกายของคุณ{'\n'}
            ข้อมูลเข้าสู่ระบบเก็บปลอดภัยใน iOS Keychain
          </Text>
        </View>

        <View style={styles.card}>
          {user?.is_anonymous ? (
            <View style={styles.guestNotice}>
              <Text style={styles.guestNoticeText}>
                ผูกบัญชีตอนนี้เพื่อย้ายแผนจาก Guest Session เข้าบัญชีถาวรอัตโนมัติ
              </Text>
            </View>
          ) : null}

          {/* Sign in with Apple (iOS App Store Guideline 4.8) */}
          <Pressable
            style={styles.appleButton}
            disabled={submitting}
            onPress={() => handleSsoInfo('apple')}
          >
            <Text style={styles.appleButtonText}>Sign in with Apple</Text>
          </Pressable>

          {/* Google Sign-In */}
          <Pressable
            style={styles.googleButton}
            disabled={submitting}
            onPress={() => handleSsoInfo('google')}
          >
            <Text style={styles.googleButtonText}>เข้าสู่ระบบด้วย Google</Text>
          </Pressable>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>หรือ</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable
            style={styles.guestButton}
            disabled={submitting}
            onPress={handleGuest}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={styles.guestButtonText}>ทดลองใช้แบบ Guest (ไม่ต้องสมัครสมาชิก)</Text>
            )}
          </Pressable>
          <Text style={styles.hint}>
            แผนและประวัติที่บันทึกในโหมด Guest สามารถผูกเข้าบัญชีถาวรภายหลังได้
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24 },
  brand: { alignItems: 'center', gap: 10 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  logoDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.warm,
    position: 'absolute',
    top: 15,
    right: 17,
  },
  logoBowl: {
    width: 34,
    height: 16,
    borderBottomLeftRadius: 17,
    borderBottomRightRadius: 17,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.bg,
    marginTop: 10,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  guestNotice: {
    backgroundColor: colors.warningBg,
    borderRadius: radius.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  guestNoticeText: { fontSize: 12, color: colors.warningText, textAlign: 'center' },
  appleButton: {
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  appleButtonText: { color: colors.card, fontSize: 15, fontWeight: '600' },
  googleButton: {
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  googleButtonText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, color: colors.subtle },
  guestButton: {
    backgroundColor: colors.soft,
    borderRadius: radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  guestButtonText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 11, color: colors.subtle, textAlign: 'center', marginTop: 2 },
});
