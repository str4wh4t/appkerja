<script setup lang="ts">
import { ref } from 'vue';
import { requestPasswordReset } from '@/services/graphql/auth.service';

const email = ref('');
const busy = ref(false);
const sent = ref(false);
const error = ref('');
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);
const rules = [
  (value: string) => Boolean(value?.trim()) || 'Email is required.',
  (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '') || 'Enter a valid email address.',
];

const submit = async () => {
  error.value = '';
  const validation = await formRef.value?.validate();
  if (!validation?.valid) return;
  busy.value = true;
  try {
    await requestPasswordReset(email.value.trim());
    sent.value = true;
  } catch (cause: any) {
    error.value = cause?.message || 'Could not send the reset email. Please try again.';
  } finally {
    busy.value = false;
  }
};
</script>

<template>
  <v-form id="forgot-password-form" ref="formRef" class="mt-5" validate-on="input lazy" @submit.prevent="submit">
    <v-alert v-if="sent" type="success" variant="tonal" color="success" icon="mdi-check-circle" density="compact" class="mb-4" rounded="md">
      Password reset link will arrive shortly.
    </v-alert>
    <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-4" rounded="md">{{ error }}</v-alert>
    <v-text-field
      v-model="email"
      label="Email Address"
      type="email"
      autocomplete="email"
      :rules="rules"
      color="primary"
      variant="outlined"
      density="compact"
      hide-details="auto"
      class="mb-4"
      @update:model-value="error = ''; sent = false"
    />
    <v-btn size="large" color="primary" block rounded="pill" type="submit" :loading="busy">
      Send reset link
    </v-btn>
  </v-form>
</template>
