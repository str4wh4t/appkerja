<script setup lang="ts">
import { getUserMe } from "@/services/graphql/auth.service";
import { sessionHasActiveRole } from "@/utils/session-role";

definePageMeta({
  layout: "blank",
});

const router = useRouter();
const config = useRuntimeConfig();
const { logoutClient } = useClientAuthLogout();

const appName = computed(() => String(config.public.appName || "BlackPearl"));
const checking = ref(true);
const backLoading = ref(false);

const goBackToLogin = async () => {
  backLoading.value = true;
  try {
    await logoutClient();
  } finally {
    backLoading.value = false;
  }
};

onMounted(async () => {
  if (!import.meta.client) return;

  if (sessionStorage.getItem("tokenPurpose") === "google_onboarding") {
    await router.replace("/auth/complete-google-profile");
    return;
  }

  const accessToken = localStorage.getItem("accessToken");
  if (!accessToken) {
    await router.replace("/auth/login");
    return;
  }

  try {
    const me = (await getUserMe()).data?.usersMe;
    if (!me?.id) {
      await logoutClient();
      return;
    }
    if (sessionHasActiveRole(me)) {
      await router.replace("/dashboards/dashboard");
      return;
    }
  } catch {
    await logoutClient();
    return;
  } finally {
    checking.value = false;
  }
});
</script>

<template>
  <div class="login-app-wrapper">
    <div
      class="auth-login position-relative d-flex align-center justify-content-center px-lg-16 px-sm-8 px-3 rounded-xl"
    >
      <div class="auth-login-wrapper position-relative rounded-xl mx-lg-16 mx-4 mx-auto w-100">
        <v-card elevation="0" class="overflow-hidden px-sm-3">
          <v-card-item class="px-sm-8 px-3">
            <v-row class="justify-md-space-around align-center py-md-8">
              <v-col cols="12" lg="5" md="6" class="d-md-flex d-none">
                <img
                  src="/images/backgrounds/login.jpg"
                  class="w-100"
                  style="border-radius: 25px"
                  alt="login-background"
                />
              </v-col>
              <v-col cols="12" lg="5" md="6">
                <div class="mt-xl-0 mt-5 mw-100 text-center">
                  <h2 class="text-h2 font-weight-bold mb-2">{{ appName }}</h2>
                  <div class="text-h6 font-weight-medium mt-3 mb-8">
                    Universitas Diponegoro
                  </div>

                  <div v-if="checking" class="no-role-panel">
                    <v-progress-circular
                      indeterminate
                      color="primary"
                      size="56"
                      width="4"
                      class="mb-5"
                    />
                    <h3 class="text-h5 font-weight-bold mb-2">Checking access</h3>
                    <p class="text-body-2 text-medium-emphasis mb-0">
                      Please wait while we confirm your account access.
                    </p>
                  </div>

                  <div v-else class="no-role-panel">
                    <div class="no-role-icon mb-5">
                      <v-icon icon="mdi-account-lock-outline" size="36" />
                    </div>
                    <h3 class="text-h5 font-weight-bold mb-2">Access not available</h3>
                    <p class="text-body-2 text-medium-emphasis mb-5">
                      Your account does not have a role in the system.
                    </p>
                    <v-alert
                      type="warning"
                      variant="tonal"
                      rounded="md"
                      density="compact"
                      class="text-start mb-5"
                    >
                      Please contact us to get access.
                    </v-alert>
                    <v-btn
                      color="primary"
                      variant="flat"
                      rounded="pill"
                      size="large"
                      block
                      :loading="backLoading"
                      @click="goBackToLogin"
                    >
                      Back to Login
                    </v-btn>
                  </div>
                </div>
              </v-col>
            </v-row>
          </v-card-item>
        </v-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.no-role-panel {
  max-width: 420px;
  margin: 0 auto;
}

.no-role-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-warning), 0.16);
  color: rgb(var(--v-theme-warning));
}
</style>
