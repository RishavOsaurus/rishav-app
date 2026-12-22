import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';

import { signIn } from './actions';
import { signInSchema, type SignInData, type SignInValues } from './sign-in-schema';

export function SignInScreen() {
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues, unknown, SignInData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  // React Native events aren't web form events, so call the submit handler without one.
  const submit = () =>
    handleSubmit(async (values) => {
      setFormError(null);
      const result = await signIn(values);
      // On success the auth listener switches the app to Home; nothing to do here.
      if (!result.ok) setFormError(result.message);
    })();

  return (
    <Screen edges={['top', 'bottom']} contentClassName="justify-center">
      <View className="gap-sm">
        <ThemedText variant="large-title">The Rishav App</ThemedText>
        <ThemedText tone="muted">Sign in to your private space.</ThemedText>
      </View>

      <Card className="gap-lg">
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Email"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.email?.message}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              ref={passwordRef}
              label="Password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          )}
        />

        {formError ? (
          <ThemedText tone="danger" accessibilityRole="alert" accessibilityLiveRegion="assertive">
            {formError}
          </ThemedText>
        ) : null}

        <Button title="Sign in" size="lg" loading={isSubmitting} onPress={submit} />
      </Card>

      <ThemedText variant="footnote" tone="muted" className="text-center">
        This app is private. There is no sign-up: the only account is created in Supabase.
      </ThemedText>
    </Screen>
  );
}
