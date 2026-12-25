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
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const { signInGuest, signInSso, user } = useAuth();
  const [provider, setProvider] = useState<'google' | 'apple' | null>(null);
  const [idToken, setIdToken] = useState('');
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

  async function handleSsoSubmit(selectedProvider: 'google' | 'apple') {
    if (!idToken.trim()) {
      setProvider(selectedProvider);
      return;
    }

    setSubmitting(true);
    try {
      await signInSso(selectedProvider, idToken.trim());
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert(
        'เข้าสู่ระบบไม่สำเร็จ',
        err instanceof Error ? err.message : 'Token ไม่ถูกต้องหรือหมดอายุ',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>H</Text>
          </View>
          <Text style={styles.title}>Healthy APP</Text>
          <Text style={styles.subtitle}>
            วางแผนตารางซ้อมและอาหารแบบยืดหยุ่น · Token เก็บปลอดภัยใน iOS Keychain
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
            onPress={() => handleSsoSubmit('apple')}
          >
            <Text style={styles.appleButtonText}>  Sign in with Apple</Text>
          </Pressable>

          {/* Google Sign-In */}
          <Pressable
            style={styles.googleButton}
            disabled={submitting}
            onPress={() => handleSsoSubmit('google')}
          >
            <Text style={styles.googleButtonText}>G  Continue with Google</Text>
          </Pressable>

          {provider ? (
            <View style={styles.tokenBox}>
              <Text style={styles.tokenLabel}>
                กรอก {provider === 'apple' ? 'Apple Identity Token' : 'Google ID Token'} (สำหรับทดสอบ / dev):
              </Text>
              <TextInput
                value={idToken}
                onChangeText={setIdToken}
                placeholder="eyJhbGciOi..."
                autoCapitalize="none"
                multiline
                style={styles.tokenInput}
              />
              <Pressable
                style={styles.submitTokenButton}
                disabled={submitting}
                onPress={() => handleSsoSubmit(provider)}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.submitTokenText}>
                    ยืนยันเข้าสู่ระบบด้วย {provider === 'apple' ? 'Apple' : 'Google'}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}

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
            <Text style={styles.guestButtonText}>ทดลองใช้แบบ Guest ก่อน (Lazy Login)</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24 },
  brand: { alignItems: 'center', gap: 8 },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#ffffff', fontSize: 28, fontWeight: '800' },
  title: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#475569', textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  guestNotice: {
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  guestNoticeText: { fontSize: 12, color: '#92400e', textAlign: 'center' },
  appleButton: {
    backgroundColor: '#000000',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  appleButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  googleButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  googleButtonText: { color: '#0f172a', fontSize: 15, fontWeight: '600' },
  tokenBox: { gap: 8, backgroundColor: '#f1f5f9', borderRadius: 12, padding: 12 },
  tokenLabel: { fontSize: 12, color: '#334155', fontWeight: '500' },
  tokenInput: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 10,
    minHeight: 64,
    fontSize: 12,
  },
  submitTokenButton: {
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  submitTokenText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { fontSize: 12, color: '#94a3b8' },
  guestButton: {
    backgroundColor: '#ecfdf5',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  guestButtonText: { color: '#047857', fontSize: 14, fontWeight: '600' },
});
