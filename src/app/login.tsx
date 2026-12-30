import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { useGym } from '../store/GymContext';
import { ActionButton, FormInput } from '../components/UI';

export default function LoginScreen() {
  const { signInWithSupabase, resetPassword, continueInDemoMode, isSupabaseReady, settings } = useGym();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleLogin = async () => {
    setError('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Please enter your staff email and password.');
      return;
    }
    setLoading(true);
    const res = await signInWithSupabase(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your staff email above, then tap Forgot password.');
      return;
    }
    setResetting(true);
    const res = await resetPassword(email);
    setResetting(false);
    if (!res.ok) {
      setError(res.error || 'Could not send reset email.');
      return;
    }
    setNotice('Password reset link sent. Check your inbox.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBlock}>
            <View style={styles.logoMark}>
              <Ionicons name="barbell" size={32} color={colors.textInverse} />
            </View>
            <Text style={styles.brandName}>Arena</Text>
            <Text style={styles.brandTag}>
              {settings.gymName && settings.gymName !== 'Your Gym'
                ? `${settings.gymName} • Staff Console`
                : 'Gym & Fitness Management Platform'}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Staff Sign In</Text>
            <Text style={styles.cardSub}>
              {isSupabaseReady
                ? 'Connected to Supabase Auth. Sign in with your staff account.'
                : 'Supabase env vars not set yet. Use Demo Mode now or add .env later.'}
            </Text>

            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isSupabaseReady ? colors.success : colors.warning },
                ]}
              />
              <Text style={styles.statusText}>
                {isSupabaseReady ? 'Supabase Cloud Ready' : 'Local Demo Mode Available'}
              </Text>
            </View>

            <FormInput
              label="Staff Email"
              value={email}
              onChangeText={setEmail}
              placeholder="admin@yourgym.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              returnKeyType="next"
            />
            <FormInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={() => void handleLogin()}
            />

            {isSupabaseReady ? (
              <Pressable
                onPress={() => void handleResetPassword()}
                disabled={resetting}
                style={styles.forgotBtn}
              >
                <Text style={styles.forgotText}>
                  {resetting ? 'Sending reset link...' : 'Forgot password?'}
                </Text>
              </Pressable>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}

            <ActionButton
              label={loading ? 'Signing in...' : 'Sign In with Supabase'}
              icon="log-in-outline"
              onPress={handleLogin}
              disabled={loading}
              style={{ marginTop: 4 }}
            />

            <View style={styles.orRow}>
              <View style={styles.line} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.line} />
            </View>

            <ActionButton
              label="Continue in Demo Mode"
              icon="flash-outline"
              variant="secondary"
              onPress={() => void continueInDemoMode()}
            />
          </View>

          <View style={styles.features}>
            <FeatureRow icon="person-add-outline" text="Instant member admissions, photo & ID upload" />
            <FeatureRow icon="qr-code-outline" text="Live QR pass generation & attendance check-in" />
            <FeatureRow icon="wallet-outline" text="Fee tracking, partial dues & shareable receipts" />
            <FeatureRow icon="fitness-outline" text="Trainers, workout routines & diet assignments" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FeatureRow({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.featureRow}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoMark: {
    width: 68,
    height: 68,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandName: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  brandTag: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  cardSub: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 19,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginVertical: spacing.md,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: spacing.sm,
    paddingVertical: 2,
  },
  forgotText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  noticeText: {
    color: colors.success,
    fontSize: 13,
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
    gap: 10,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  orText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  features: {
    marginTop: spacing.xl,
    gap: 10,
    paddingHorizontal: spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
