<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { activateAccount, resetPassword, verifyEmail } from '@/services/graphql/auth.service';

const props = defineProps<{ mode: 'reset' | 'activation' | 'verify' }>();
const route = useRoute();
const token = computed(() => String(route.query.token || ''));
const password = ref('');
const confirmPassword = ref('');
const showPassword = ref(false);
const showConfirmPassword = ref(false);
const busy = ref(false);
const done = ref(false);
const error = ref('');
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);
const title = computed(() => ({ reset: 'Reset Password', activation: 'Activate Account', verify: 'Verify your email' })[props.mode]);
const passwordRules = [
  (value: string) => String(value || '').length >= 8 || 'Password must be at least 8 characters.',
  (value: string) => String(value || '').length <= 128 || 'password must be shorter than or equal to 128 characters',
  (value: string) => /^(?=.*[0-9])(?=.*[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]).{8,}$/.test(String(value || '')) || 'Password must include at least one number and one symbol.',
];
const confirmPasswordRules = [
  (value: string) => Boolean(value) || 'Confirm password is required.',
  (value: string) => value === password.value || 'Passwords do not match.',
];

const submit = async () => {
  error.value = '';
  if (!token.value) { error.value = 'This link is missing its token.'; return; }
  if (props.mode !== 'verify') {
    const result = await formRef.value?.validate();
    if (!result?.valid) return;
  }
  busy.value = true;
  try {
    if (props.mode === 'verify') await verifyEmail(token.value);
    else if (props.mode === 'activation') await activateAccount(token.value, password.value);
    else await resetPassword(token.value, password.value);
    done.value = true;
  } catch (cause: any) {
    error.value = cause?.message || 'This link could not be used. Request a new one and try again.';
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <div>
    <h2 class="text-h4 font-weight-bold mb-4">{{ title }}</h2>
    <v-alert
      v-if="done"
      type="success"
      variant="tonal"
      color="success"
      icon="mdi-check-circle"
      density="compact"
      class="mb-4"
      rounded="md"
    >
      {{ mode === 'verify' ? 'Your email address is verified.' : mode === 'activation' ? 'Your account is active. You can sign in now.' : 'Your password has been updated. You can sign in now.' }}
    </v-alert>
    <template v-else>
      <v-form :id="`${mode}-email-action-form`" ref="formRef" validate-on="input lazy" @submit.prevent="submit">
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          rounded="md"
        >
          {{ error }}
        </v-alert>
        <v-text-field
          v-if="mode !== 'verify'"
          v-model="password"
          label="New password"
          :type="showPassword ? 'text' : 'password'"
          :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
          @click:append-inner="showPassword = !showPassword"
          autocomplete="new-password"
          :rules="passwordRules"
          color="primary"
          variant="outlined"
          class="mb-3"
        />
        <v-text-field
          v-if="mode !== 'verify'"
          v-model="confirmPassword"
          label="Confirm password"
          :type="showConfirmPassword ? 'text' : 'password'"
          :append-inner-icon="showConfirmPassword ? 'mdi-eye-off' : 'mdi-eye'"
          @click:append-inner="showConfirmPassword = !showConfirmPassword"
          autocomplete="new-password"
          :rules="confirmPasswordRules"
          color="primary"
          variant="outlined"
          class="mb-3"
        />
        <v-btn color="primary" size="large" rounded="pill" block type="submit" :loading="busy">
          {{ mode === 'verify' ? 'Verify email' : mode === 'activation' ? 'Activate account' : 'Update password' }}
        </v-btn>
      </v-form>
    </template>
    <v-btn to="/auth/login" variant="text" block class="mt-4">Back to login</v-btn>
  </div>
</template>
