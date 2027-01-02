<script setup lang="ts">
import CompleteEmailAction from '@/components/auth/CompleteEmailAction.vue';
import { computed } from 'vue';
definePageMeta({ layout: 'blank' });
const config = useRuntimeConfig();
const appName = computed(() => String(config.public.appName || 'BlackPearl'));
</script>

<template>
  <div class="authentication">
    <v-container fluid class="pa-3">
      <v-row class="h-100vh d-flex justify-center align-center">
        <v-col cols="12" class="d-flex align-center justify-center">
          <div class="boxed-auth-wrap w-100">
            <v-card elevation="10" class="px-sm-1 px-0 mx-auto" max-width="450">
              <v-card-item class="pa-sm-8 pa-6">
                <div class="d-flex justify-center mb-5">
                  <LcFullLogo />
                </div>
                <p class="text-subtitle-1 text-medium-emphasis text-center mb-6">
                  Set a password for your {{ appName }} account to complete activation. This link can only be used once.
                </p>
                <CompleteEmailAction mode="activation" />
              </v-card-item>
            </v-card>
          </div>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>
