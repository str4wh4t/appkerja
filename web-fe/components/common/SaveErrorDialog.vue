<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean;
  title: string;
  message: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const close = () => {
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="props.modelValue"
    max-width="520"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-error text-white">
        {{ title }}
      </v-card-title>
      <v-card-text class="pa-5">
        {{ message }}
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn
          color="secondary"
          variant="tonal"
          class="px-4 rounded-pill"
          @click="close"
        >
          Close
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
