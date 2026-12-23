<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { BrandTelegramIcon } from "vue-tabler-icons";
import {
  deleteMessageDraft,
  getMessageRecipients,
  getMessageAttachmentLimits,
  getMessageThread,
  getMessageThreads,
  markMessageAsRead,
  saveMessageDraft,
  sendMessage,
  type MessageAttachmentRow,
  type MessageParty,
  type MessageRow,
  type MessageThreadDetail,
  type MessageThreadListItem,
} from "@/services/graphql/messages.service";
import { registerAppPoll } from "@/composables/useAppPolling";
import { readSessionUserId } from "@/services/graphql/user-permissions.service";

definePageMeta({
  middleware: ["auth"],
});

const THREAD_PAGE_SIZE = 25;

const route = useRoute();

const folder = ref<"all" | "draft">("all");
const total = ref(0);
const search = ref("");
const rows = ref<MessageThreadListItem[]>([]);
const selected = ref<MessageThreadDetail | null>(null);
const loadingList = ref(false);
const folderLoading = ref(false);
const composeOpening = ref(false);
const draftDeleting = ref(false);
const loadingMore = ref(false);
const loadingThread = ref(false);
const successSnackbar = ref(false);
const successMessage = ref("");
const errorSnackbar = ref(false);
const errorSnackTitle = ref("");
const errorSnackDescription = ref("");
const listEl = ref<HTMLElement | null>(null);
const sessionUserId = readSessionUserId();
const openingLetterId = ref<string | null>(null);
const previewOpen = ref(false);
const previewFile = ref<MessageAttachmentRow | null>(null);

const showErrorSnack = (title: string, description?: string | null) => {
  errorSnackTitle.value = (title || "Something went wrong").trim();
  errorSnackDescription.value = String(description ?? "").trim();
  errorSnackbar.value = true;
};

const composeOpen = ref(false);
const composeDraftId = ref<string | undefined>();
const composeRecipientId = ref<string | null>(null);
const composeSubject = ref("");
const composeBody = ref("");
const composeFiles = ref<File[]>([]);
const composeExistingAttachmentCount = ref(0);
const attachmentLimits = ref<{ maxCount: number; maxBytes: number } | null>(null);
const composeSaving = ref(false);
const recipientSearch = ref("");
const recipients = ref<MessageParty[]>([]);
const pinnedRecipient = ref<MessageParty | null>(null);
const recipientLoading = ref(false);
let recipientRequest = 0;

const replyBody = ref("");
const replyFiles = ref<File[]>([]);
const replySending = ref(false);
const replyFormRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);
const replyBodyRules = [
  (v: string) => !!String(v || "").trim() || "Reply is required",
  (v: string) =>
    String(v || "").trim().length <= 10000 ||
    "Reply must be at most 10000 characters",
];
const composeFormRef = ref<{
  validate: () => Promise<{ valid: boolean }>;
  resetValidation: () => void;
} | null>(null);
const composeRecipientRules = [
  (v: string | null) => !!v || "Recipient is required",
];
const composeSubjectRules = [
  (v: string) => !!String(v || "").trim() || "Subject is required",
  (v: string) =>
    String(v || "").trim().length <= 200 ||
    "Subject must be at most 200 characters",
];
const composeBodyRules = [
  (v: string) => !!String(v || "").trim() || "Message is required",
  (v: string) =>
    String(v || "").trim().length <= 10000 ||
    "Message must be at most 10000 characters",
];
const composeFileInput = ref<HTMLInputElement | null>(null);
const replyFileInput = ref<HTMLInputElement | null>(null);

let searchTimer: ReturnType<typeof setTimeout> | null = null;
let recipientTimer: ReturnType<typeof setTimeout> | null = null;
let stopMessagesPoll: (() => void) | null = null;

const hasMore = computed(() => rows.value.length < total.value);

const partyLabel = (party?: MessageParty | null) =>
  party?.fullname || party?.username || "Unknown user";

const partyInitials = (party?: MessageParty | null) => {
  const label = partyLabel(party);
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
};

const formatWhen = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatSize = (bytes?: number | null) => {
  const size = Number(bytes || 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const attachmentIcon = (file: MessageAttachmentRow) => {
  if (file.mimeType === "application/pdf") return "mdi-file-pdf-box";
  if (file.mimeType === "image/jpeg" || file.mimeType === "image/png") {
    return "mdi-file-image";
  }
  return "mdi-paperclip";
};

const previewHref = computed(() => previewFile.value?.url || "");
const previewKind = computed<"pdf" | "image" | "unavailable">(() => {
  const file = previewFile.value;
  if (!file?.url) return "unavailable";
  if (file.mimeType === "application/pdf") return "pdf";
  if (file.mimeType === "image/jpeg" || file.mimeType === "image/png") return "image";
  return "unavailable";
});

const openAttachmentPreview = (file: MessageAttachmentRow) => {
  if (!file.url) {
    showErrorSnack("This file is not available");
    return;
  }
  previewFile.value = file;
  previewOpen.value = true;
};

const closeAttachmentPreview = () => {
  previewOpen.value = false;
};

const pickFiles = (target: "compose" | "reply") => {
  if (target === "compose") composeFileInput.value?.click();
  else replyFileInput.value?.click();
};

const onFilesPicked = async (event: Event, target: "compose" | "reply") => {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files || []);
  input.value = "";
  if (!picked.length) return;
  try {
    if (!attachmentLimits.value) {
      const response = await getMessageAttachmentLimits();
      attachmentLimits.value = response.data?.messagesAttachmentLimits ?? null;
    }
    const limits = attachmentLimits.value;
    if (!limits) throw new Error("Attachment limits are unavailable. Please try again.");
    const current = target === "compose" ? composeFiles.value : replyFiles.value;
    const existing = target === "compose" ? composeExistingAttachmentCount.value : 0;
    if (existing + current.length + picked.length > limits.maxCount) {
      throw new Error(`A message can have at most ${limits.maxCount} attachments.`);
    }
    if (picked.some((file) => !["application/pdf", "image/jpeg", "image/png"].includes(file.type.toLowerCase().trim()))) {
      throw new Error("Attachment must be a PDF, JPEG, or PNG file.");
    }
    if (picked.some((file) => file.size > limits.maxBytes)) {
      throw new Error(`File size must not exceed ${limits.maxBytes / (1024 * 1024)} MB.`);
    }
  } catch (error: any) {
    showErrorSnack("Unable to add attachments", error?.message);
    return;
  }
  if (target === "compose") composeFiles.value = [...composeFiles.value, ...picked];
  else replyFiles.value = [...replyFiles.value, ...picked];
};

const removePickedFile = (target: "compose" | "reply", index: number) => {
  if (target === "compose") {
    composeFiles.value = composeFiles.value.filter((_, itemIndex) => itemIndex !== index);
    return;
  }
  replyFiles.value = replyFiles.value.filter((_, itemIndex) => itemIndex !== index);
};

const fetchThreadPage = async (
  page: number,
  options?: { silent?: boolean },
) => {
  const result = await getMessageThreads(
    {
      page,
      limit: THREAD_PAGE_SIZE,
      search: search.value.trim() || undefined,
      folder: folder.value,
    },
    options,
  );
  return result.data?.messagesFindAllPaginated;
};

const fillListIfNeeded = async () => {
  await nextTick();
  const el = listEl.value;
  if (!el || loadingList.value || loadingMore.value || !hasMore.value) return;
  if (el.scrollHeight <= el.clientHeight + 8) {
    await loadMoreThreads();
  }
};

const resetThreads = async (keepSelection = false) => {
  loadingList.value = true;
  try {
    const payload = await fetchThreadPage(1);
    rows.value = payload?.data ?? [];
    total.value = payload?.total ?? 0;
    if (!keepSelection) selected.value = null;
  } catch (error: any) {
    showErrorSnack("Failed to load messages", error?.message);
  } finally {
    loadingList.value = false;
  }
  await fillListIfNeeded();
};

const refreshFirstPage = async () => {
  try {
    const payload = await fetchThreadPage(1, { silent: true });
    const first = payload?.data ?? [];
    const firstIds = new Set(first.map((row) => row.id));
    const rest = rows.value.filter((row) => !firstIds.has(row.id));
    rows.value = [...first, ...rest];
    total.value = payload?.total ?? total.value;
  } catch {
    // Keep the current list when a poll fails.
  }
};

const loadMoreThreads = async () => {
  if (loadingList.value || loadingMore.value || !hasMore.value) return;
  loadingMore.value = true;
  try {
    const nextPage = Math.floor(rows.value.length / THREAD_PAGE_SIZE) + 1;
    const payload = await fetchThreadPage(nextPage);
    const incoming = payload?.data ?? [];
    const seen = new Set(rows.value.map((row) => row.id));
    rows.value = [...rows.value, ...incoming.filter((row) => !seen.has(row.id))];
    total.value = payload?.total ?? total.value;
  } catch (error: any) {
    showErrorSnack("Failed to load more messages", error?.message);
  } finally {
    loadingMore.value = false;
  }
  await fillListIfNeeded();
};

const onListScroll = () => {
  const el = listEl.value;
  if (!el) return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
    loadMoreThreads();
  }
};

const openThread = async (
  threadId: string,
  options: { silent?: boolean } = {},
) => {
  if (!threadId) return;
  const keepReply = selected.value?.id === threadId;
  if (!options.silent) loadingThread.value = true;
  try {
    const result = await getMessageThread(
      threadId,
      options.silent ? { silent: true } : undefined,
    );
    selected.value = result.data?.messagesFindThread ?? null;
    if (!keepReply) {
      replyBody.value = "";
      replyFiles.value = [];
      replyFormRef.value?.resetValidation();
    }
    if (!options.silent) await refreshFirstPage();
  } catch (error: any) {
    if (!options.silent) {
      showErrorSnack("Failed to open the message", error?.message);
    }
  } finally {
    if (!options.silent) loadingThread.value = false;
  }
};

const isUnreadLetter = (item: MessageRow) =>
  item.status === "sent" &&
  item.recipientId === sessionUserId &&
  !item.readAt;

const openLetter = async (item: MessageRow) => {
  if (!selected.value || openingLetterId.value) return;
  openingLetterId.value = item.id;
  try {
    const result = await markMessageAsRead(item.id);
    const readAt = result.data?.messagesMarkAsRead?.readAt ?? new Date().toISOString();
    selected.value = {
      ...selected.value,
      messages: selected.value.messages.map((row) =>
        row.id === item.id ? { ...row, readAt } : row,
      ),
    };
    await refreshFirstPage();
  } catch (error: any) {
    showErrorSnack("Failed to open the message", error?.message);
  } finally {
    openingLetterId.value = null;
  }
};

const openThreadFromRoute = async () => {
  const threadId = String(route.query.thread || "");
  if (!threadId) return;
  await openThread(threadId);
};

const recipientApiSearch = (raw: string) => {
  const query = String(raw ?? "").trim();
  const selected = pinnedRecipient.value;
  if (selected && query === partyLabel(selected)) return "";
  return query;
};

const loadRecipients = async (term = "") => {
  const requestId = ++recipientRequest;
  recipientLoading.value = true;
  const query = recipientApiSearch(term);
  const preserve = pinnedRecipient.value;
  try {
    const result = await getMessageRecipients({
      page: 1,
      limit: 100,
      search: query || undefined,
    });
    if (requestId !== recipientRequest) return;
    const rows = result.data?.messageRecipientsFindAllPaginated.data ?? [];
    if (preserve && !rows.some((row) => row.id === preserve.id)) {
      rows.unshift(preserve);
    }
    recipients.value = rows;
  } catch (error: any) {
    if (requestId !== recipientRequest) return;
    showErrorSnack("Failed to load recipients", error?.message);
  } finally {
    if (requestId === recipientRequest) recipientLoading.value = false;
  }
};

const openCompose = async (draft?: MessageThreadListItem) => {
  composeOpening.value = true;
  composeFiles.value = [];
  composeExistingAttachmentCount.value = 0;
  recipientSearch.value = "";
  composeDraftId.value = draft?.draftId || undefined;
  composeRecipientId.value = draft?.counterpart.id ?? null;
  pinnedRecipient.value = draft?.counterpart ?? null;
  composeSubject.value = draft?.subject === "(No subject)" ? "" : draft?.subject || "";
  composeBody.value = "";
  try {
    if (draft?.id) {
      try {
        const result = await getMessageThread(draft.id);
        const detail = result.data?.messagesFindThread;
        const draftMessage = detail?.messages.find((item) => item.status === "draft");
        if (draftMessage) {
          composeExistingAttachmentCount.value = draftMessage.attachments.length;
          composeDraftId.value = draftMessage.id;
          composeRecipientId.value = draftMessage.recipientId;
          if (detail?.counterpart?.id === draftMessage.recipientId) {
            pinnedRecipient.value = detail.counterpart;
          }
          composeSubject.value =
            draftMessage.subject === "(No subject)" ? "" : draftMessage.subject;
          composeBody.value = draftMessage.body;
        }
      } catch (error: any) {
        showErrorSnack("Failed to open the draft", error?.message);
        return;
      }
    }
    composeOpen.value = true;
    await nextTick();
    composeFormRef.value?.resetValidation();
    await loadRecipients();
  } finally {
    composeOpening.value = false;
  }
};

const validateCompose = async () => {
  const result = await composeFormRef.value?.validate();
  return Boolean(result?.valid);
};

const saveDraft = async () => {
  if (!(await validateCompose())) return;
  composeSaving.value = true;
  try {
    await saveMessageDraft({
      id: composeDraftId.value,
      recipientId: composeRecipientId.value,
      subject: composeSubject.value,
      body: composeBody.value,
      files: composeFiles.value,
    });
    composeOpen.value = false;
    successMessage.value = "Draft has been saved.";
    successSnackbar.value = true;
    folder.value = "draft";
    await resetThreads(false);
  } catch (error: any) {
    showErrorSnack("Failed to save the draft", error?.message);
  } finally {
    composeSaving.value = false;
  }
};

const sendCompose = async () => {
  if (!(await validateCompose())) return;
  composeSaving.value = true;
  try {
    const result = await sendMessage({
      draftId: composeDraftId.value,
      recipientId: composeRecipientId.value,
      subject: composeSubject.value,
      body: composeBody.value,
      files: composeFiles.value,
    });
    const threadId =
      (result as any)?.data?.messagesSend?.threadId || selected.value?.id;
    composeOpen.value = false;
    successMessage.value = "Message has been sent.";
    successSnackbar.value = true;
    folder.value = "all";
    await resetThreads(false);
    if (threadId) await openThread(threadId);
  } catch (error: any) {
    showErrorSnack("Failed to send the message", error?.message);
  } finally {
    composeSaving.value = false;
  }
};

const sendReply = async () => {
  if (!selected.value) return;
  const result = await replyFormRef.value?.validate();
  if (!result?.valid) return;
  replySending.value = true;
  try {
    await sendMessage({
      threadId: selected.value.id,
      recipientId: selected.value.counterpart.id,
      body: replyBody.value,
      files: replyFiles.value,
    });
    replyBody.value = "";
    replyFiles.value = [];
    replyFormRef.value?.resetValidation();
    successMessage.value = "Message has been sent.";
    successSnackbar.value = true;
    await openThread(selected.value.id);
  } catch (error: any) {
    showErrorSnack("Failed to send the reply", error?.message);
  } finally {
    replySending.value = false;
  }
};

const removeDraft = async (draftId: string) => {
  draftDeleting.value = true;
  try {
    await deleteMessageDraft(draftId);
    successMessage.value = "Draft has been deleted.";
    successSnackbar.value = true;
    selected.value = null;
    composeOpen.value = false;
    await resetThreads(false);
  } catch (error: any) {
    showErrorSnack("Failed to delete the draft", error?.message);
  } finally {
    draftDeleting.value = false;
  }
};

const onSearch = () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    resetThreads(false);
  }, 350);
};

watch(folder, async () => {
  selected.value = null;
  folderLoading.value = true;
  try {
    await resetThreads(false);
  } finally {
    folderLoading.value = false;
  }
});

watch(composeRecipientId, (id) => {
  if (!id) {
    pinnedRecipient.value = null;
    return;
  }
  const found = recipients.value.find((item) => item.id === id);
  if (found) pinnedRecipient.value = found;
});

watch(recipientSearch, (value) => {
  if (recipientTimer) clearTimeout(recipientTimer);
  recipientTimer = setTimeout(() => loadRecipients(value), 350);
});

const pollMessages = async () => {
  await refreshFirstPage();
  if (selected.value?.id) {
    await openThread(selected.value.id, { silent: true });
  }
};

watch(
  () => String(route.query.thread || ""),
  async (threadId) => {
    if (!threadId) return;
    await openThreadFromRoute();
  },
);

watch(
  () => selected.value?.id || "",
  () => {
    closeAttachmentPreview();
  },
);

onMounted(async () => {
  await resetThreads(false);
  await openThreadFromRoute();
  stopMessagesPoll = registerAppPoll("messages", 15000, pollMessages);
});

onBeforeUnmount(() => {
  stopMessagesPoll?.();
  stopMessagesPoll = null;
  if (searchTimer) clearTimeout(searchTimer);
  if (recipientTimer) clearTimeout(recipientTimer);
});

const sentMessages = computed(
  () => selected.value?.messages.filter((row) => row.status === "sent") ?? [],
);
</script>

<template>
  <v-card elevation="10">
    <div class="pa-6 border-b">
      <h1 class="text-h4 font-weight-bold mb-1">Messages</h1>
      <p class="text-subtitle-1 text-medium-emphasis mb-0">
        Internal mail with people in the active tenant.
      </p>
    </div>

    <v-card-text>
      <div class="list-toolbar-row messages-toolbar mb-4">
        <v-text-field
          v-model="search"
          label="Search"
          variant="outlined"
          density="compact"
          hide-details
          prepend-inner-icon="mdi-magnify"
          clearable
          class="list-search-field"
          @update:model-value="onSearch"
        />
        <div class="messages-toolbar-actions">
          <v-btn
            color="success"
            class="mobile-icon-btn"
            prepend-icon="mdi-plus"
            variant="tonal"
            density="compact"
            height="40"
            aria-label="Compose"
            :loading="composeOpening"
            @click="openCompose()"
          >
            Compose
          </v-btn>
        </div>
      </div>

      <div class="messages-shell">
        <div class="messages-list-pane">
          <v-progress-linear v-if="loadingList" indeterminate class="mb-2" />
          <div class="messages-list">
            <div class="messages-list-tabs">
              <v-btn
                :variant="folder === 'all' ? 'tonal' : 'text'"
                color="primary"
                :loading="folderLoading && folder === 'all'"
                @click="folder = 'all'"
              >
                Mail
              </v-btn>
              <v-btn
                :variant="folder === 'draft' ? 'tonal' : 'text'"
                color="primary"
                :loading="folderLoading && folder === 'draft'"
                @click="folder = 'draft'"
              >
                Draft
              </v-btn>
            </div>
            <div
              ref="listEl"
              class="messages-list-scroll"
              @scroll="onListScroll"
            >
              <v-list v-if="rows.length" class="py-0">
                <v-list-item
                  v-for="row in rows"
                  :key="row.id"
                  :active="selected?.id === row.id"
                  :ripple="false"
                  class="messages-list-item"
                  @click="folder === 'draft' ? openCompose(row) : openThread(row.id)"
                >
                  <template #prepend>
                    <v-avatar color="primary" variant="tonal" size="40">
                      <v-img
                        v-if="row.counterpart.avatarUrl"
                        :src="row.counterpart.avatarUrl"
                        :alt="partyLabel(row.counterpart)"
                      />
                      <span v-else class="text-caption font-weight-bold">
                        {{ partyInitials(row.counterpart) }}
                      </span>
                    </v-avatar>
                  </template>
                  <v-list-item-title :class="{ 'font-weight-bold': row.unreadCount }">
                    {{ partyLabel(row.counterpart) }}
                  </v-list-item-title>
                  <v-list-item-subtitle>
                    {{ row.subject }}
                  </v-list-item-subtitle>
                  <div class="messages-list-time messages-time text-medium-emphasis">
                    {{ formatWhen(row.updatedAt) }}
                  </div>
                </v-list-item>
              </v-list>
              <div v-else-if="!loadingList" class="text-medium-emphasis pa-6 text-center">
                {{ folder === "draft" ? "No drafts yet." : "No messages yet." }}
              </div>
              <div v-if="loadingMore" class="text-caption text-medium-emphasis text-center py-3">
                Loading more...
              </div>
            </div>
          </div>
        </div>

        <div class="messages-read-pane">
          <v-card variant="outlined" class="messages-read-card">
            <v-card-text v-if="loadingThread">Loading conversation...</v-card-text>
            <div v-else-if="!selected" class="messages-empty">
              <div class="messages-empty-mark">
                <v-icon size="42" color="primary">mdi-email-open-outline</v-icon>
              </div>
              <div class="text-h6 mb-1">Select a message to read it</div>
              <div class="text-body-2 text-medium-emphasis">
                Choose a conversation from the list. The subject and letters will
                open here.
              </div>
            </div>
            <template v-else>
              <div class="messages-conversation">
                <div class="messages-thread-header pa-6 border-b">
                  <div class="text-h4 font-weight-bold mb-1">{{ selected.subject }}</div>
                  <p class="text-subtitle-1 text-medium-emphasis mb-0">
                    {{ selected.tenantName || selected.tenantCode || "" }}
                  </p>
                </div>
                <div class="messages-thread">
                  <div
                    v-for="item in sentMessages"
                    :key="item.id"
                    :class="[
                      'messages-letter',
                      item.id === sentMessages[sentMessages.length - 1]?.id
                        ? 'mb-8'
                        : 'mb-4',
                    ]"
                  >
                    <div class="d-flex align-center ga-3 mb-3">
                      <v-avatar color="primary" variant="tonal" size="36">
                        <v-img
                          v-if="item.sender.avatarUrl"
                          :src="item.sender.avatarUrl"
                          :alt="partyLabel(item.sender)"
                        />
                        <span v-else class="text-caption font-weight-bold">
                          {{ partyInitials(item.sender) }}
                        </span>
                      </v-avatar>
                      <div>
                        <div class="font-weight-bold">{{ partyLabel(item.sender) }}</div>
                        <div class="messages-time text-medium-emphasis">
                          {{ formatWhen(item.sentAt || item.createdAt) }}
                        </div>
                      </div>
                    </div>
                    <div v-if="isUnreadLetter(item)" class="messages-letter-closed">
                      <div class="text-subtitle-1 font-weight-bold mb-1">New message</div>
                      <div class="text-body-2 text-medium-emphasis mb-4">
                        Open this letter to read the message.
                      </div>
                      <v-btn
                        color="success"
                        variant="tonal"
                        class="rounded-pill messages-letter-open"
                        prepend-icon="mdi-email-open-outline"
                        :loading="openingLetterId === item.id"
                        @click="openLetter(item)"
                      >
                        Open
                      </v-btn>
                    </div>
                    <template v-else>
                      <div class="messages-letter-body">{{ item.body }}</div>
                      <div v-if="item.attachments.length" class="mt-4">
                        <div class="text-caption text-medium-emphasis mb-2">
                          Attachments
                        </div>
                        <button
                          v-for="file in item.attachments"
                          :key="file.id"
                          type="button"
                          class="messages-attachment"
                          @click="openAttachmentPreview(file)"
                        >
                          <v-icon size="28" color="primary">
                            {{ attachmentIcon(file) }}
                          </v-icon>
                          <div class="min-w-0">
                            <div class="text-body-2 font-weight-medium text-truncate">
                              {{ file.fileName }}
                            </div>
                            <div class="text-caption text-medium-emphasis">
                              {{ formatSize(file.sizeBytes) }}
                            </div>
                          </div>
                        </button>
                      </div>
                    </template>
                  </div>
                </div>
                <div class="messages-reply-panel">
                  <div v-if="selected.canReply" class="px-4 pb-4 pt-1">
                    <v-form
                      id="message-reply-form"
                      ref="replyFormRef"
                      validate-on="input lazy"
                      @submit.prevent="sendReply"
                    >
                      <v-textarea
                        v-model="replyBody"
                        label="Reply"
                        color="primary"
                        variant="outlined"
                        density="compact"
                        rows="4"
                        hide-details="auto"
                        :rules="replyBodyRules"
                      />
                      <div v-if="replyFiles.length" class="d-flex flex-wrap ga-2 mt-3">
                        <v-chip
                          v-for="(file, index) in replyFiles"
                          :key="`${file.name}-${index}`"
                          size="small"
                          closable
                          @click:close="removePickedFile('reply', index)"
                        >
                          {{ file.name }}
                        </v-chip>
                      </div>
                      <div class="d-flex align-center justify-end ga-2 mt-3">
                        <input
                          ref="replyFileInput"
                          class="d-none"
                          type="file"
                          multiple
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          @change="onFilesPicked($event, 'reply')"
                        />
                        <v-btn
                          icon
                          type="button"
                          variant="text"
                          color="primary"
                          aria-label="Attach files"
                          @click="pickFiles('reply')"
                        >
                          <v-icon>mdi-paperclip</v-icon>
                        </v-btn>
                        <v-btn
                          type="submit"
                          color="success"
                          variant="tonal"
                          class="rounded-pill"
                          :loading="replySending"
                        >
                          <template #prepend>
                            <BrandTelegramIcon size="18" stroke-width="1.5" />
                          </template>
                          Send
                        </v-btn>
                      </div>
                    </v-form>
                  </div>
                  <div v-else class="messages-reply-closed">
                    <div class="text-subtitle-1 font-weight-bold mb-1">
                      Reply unavailable
                    </div>
                    <div class="text-body-2 text-medium-emphasis">
                      You can still read this conversation, but can't send any
                      reply.
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </v-card>
        </div>
      </div>

      <v-snackbar
        v-model="successSnackbar"
        location="top right"
        color="success"
        rounded="pill"
        timeout="2500"
      >
        <div class="d-flex align-center ga-2">
          <v-icon size="18">mdi-check-circle-outline</v-icon>
          <span>{{ successMessage }}</span>
        </div>
      </v-snackbar>

      <v-snackbar
        v-model="errorSnackbar"
        location="top right"
        color="error"
        rounded="lg"
        timeout="4000"
        max-width="420"
      >
        <div class="d-flex align-start ga-3">
          <v-icon size="20" class="mt-0">mdi-alert-circle-outline</v-icon>
          <div class="snackbar-error-text">
            <div class="text-body-1 font-weight-medium">{{ errorSnackTitle }}</div>
            <div
              v-if="errorSnackDescription"
              class="text-body-2 text-medium-emphasis mt-1"
            >
              {{ errorSnackDescription }}
            </div>
          </div>
        </div>
      </v-snackbar>
    </v-card-text>
  </v-card>

  <v-dialog v-model="composeOpen" max-width="640" persistent>
    <v-card>
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">
        {{ composeDraftId ? "Edit draft" : "Compose message" }}
      </v-card-title>
      <v-card-text class="pa-5">
        <v-form
          id="message-compose-form"
          ref="composeFormRef"
          validate-on="input lazy"
          @submit.prevent="sendCompose"
        >
          <v-autocomplete
            v-model="composeRecipientId"
            v-model:search="recipientSearch"
            :items="recipients"
            :item-title="(item) => partyLabel(item)"
            item-value="id"
            label="To"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            no-filter
            :loading="recipientLoading"
            :rules="composeRecipientRules"
            class="mb-3"
          />
          <v-text-field
            v-model="composeSubject"
            label="Subject"
            color="primary"
            variant="outlined"
            density="compact"
            hide-details="auto"
            :rules="composeSubjectRules"
            class="mb-3"
          />
          <v-textarea
            v-model="composeBody"
            label="Message"
            color="primary"
            variant="outlined"
            density="compact"
            rows="6"
            hide-details="auto"
            :rules="composeBodyRules"
            class="mb-3"
          />
          <div v-if="composeFiles.length" class="d-flex flex-wrap ga-2">
            <v-chip
              v-for="(file, index) in composeFiles"
              :key="`${file.name}-${index}`"
              size="small"
              closable
              @click:close="removePickedFile('compose', index)"
            >
              {{ file.name }}
            </v-chip>
          </div>
        </v-form>
      </v-card-text>
      <v-card-actions class="pa-5">
        <v-btn
          v-if="composeDraftId"
          color="error"
          variant="tonal"
          class="rounded-pill"
          :loading="draftDeleting"
          :disabled="composeSaving"
          @click="removeDraft(composeDraftId)"
        >
          Delete draft
        </v-btn>
        <v-spacer />
        <input
          ref="composeFileInput"
          class="d-none"
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          @change="onFilesPicked($event, 'compose')"
        />
        <v-btn
          icon
          variant="text"
          color="primary"
          aria-label="Attach files"
          @click="pickFiles('compose')"
        >
          <v-icon>mdi-paperclip</v-icon>
        </v-btn>
        <v-btn
          type="submit"
          form="message-compose-form"
          color="success"
          variant="tonal"
          class="rounded-pill"
          :loading="composeSaving"
          :disabled="draftDeleting"
        >
          <template #prepend>
            <BrandTelegramIcon size="18" stroke-width="1.5" />
          </template>
          Send
        </v-btn>
        <v-btn
          type="button"
          color="primary"
          variant="tonal"
          class="rounded-pill"
          :loading="composeSaving"
          :disabled="draftDeleting"
          @click="saveDraft"
        >
          Save draft
        </v-btn>
        <v-btn
          color="secondary"
          variant="tonal"
          class="px-4 rounded-pill"
          @click="composeOpen = false"
        >
          Close
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="previewOpen" max-width="1120" scrollable @after-leave="previewFile = null">
    <v-card class="messages-attachment-preview">
      <v-card-title class="text-h6 pa-5 border-b bg-primary text-white">
        {{ previewFile?.fileName || "Preview attachment" }}
      </v-card-title>
      <v-card-text class="pa-0 messages-attachment-preview__content">
        <iframe
          v-if="previewKind === 'pdf' && previewHref"
          :src="previewHref"
          :title="`Preview ${previewFile?.fileName || 'attachment'}`"
          class="messages-attachment-preview__frame"
        />
        <div
          v-else-if="previewKind === 'image' && previewHref"
          class="messages-attachment-preview__image-wrap"
        >
          <img
            :src="previewHref"
            :alt="previewFile?.fileName || 'Preview attachment'"
            class="messages-attachment-preview__image"
          />
        </div>
        <div v-else class="pa-5 text-body-2 text-medium-emphasis">
          This file cannot be previewed here. Use Open in new tab to view it.
        </div>
      </v-card-text>
      <v-card-actions class="pa-5 border-t">
        <v-spacer />
        <v-btn
          v-if="previewHref"
          :href="previewHref"
          target="_blank"
          rel="noopener noreferrer"
          color="primary"
          variant="tonal"
          class="rounded-pill px-4"
          prepend-icon="mdi-open-in-new"
        >
          Open in new tab
        </v-btn>
        <v-btn
          color="secondary"
          variant="tonal"
          class="px-4 rounded-pill"
          @click="closeAttachmentPreview"
        >
          Close
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.snackbar-error-text {
  max-width: 340px;
  word-break: break-word;
}

.messages-shell {
  display: flex;
  align-items: stretch;
  gap: 16px;
  min-height: 560px;
  height: calc(100vh - 280px);
}

.messages-list-pane {
  width: 360px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.messages-list {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  overflow: hidden;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.messages-list-tabs {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  flex-shrink: 0;
}

.messages-list-scroll {
  overflow: auto;
  flex: 1;
  min-height: 0;
}

.messages-list :deep(.v-list) {
  border-radius: 0;
}

.messages-list-item {
  position: relative;
  overflow: hidden;
  border-radius: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: inherit;
  padding-top: 8px;
  padding-bottom: 8px;
}

.messages-list-item::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 0;
  background-color: rgba(var(--v-theme-info), 0.12);
  transition: width 0.4s ease-in-out;
  z-index: 0;
  pointer-events: none;
}

.messages-list-item:hover::before,
.messages-list-item.v-list-item--active::before,
.messages-list-item.v-list-item--active:hover::before {
  width: 100%;
}

.messages-list-item::after {
  display: none;
}

.messages-list-item :deep(.v-list-item__overlay),
.messages-list-item:hover :deep(.v-list-item__overlay),
.messages-list-item:focus :deep(.v-list-item__overlay),
.messages-list-item:focus-visible :deep(.v-list-item__overlay),
.messages-list-item.v-list-item--active :deep(.v-list-item__overlay),
.messages-list-item.v-list-item--active:hover :deep(.v-list-item__overlay),
.messages-list-item.v-list-item--active:focus :deep(.v-list-item__overlay),
.messages-list-item.v-list-item--active:focus-visible :deep(.v-list-item__overlay) {
  opacity: 0 !important;
}

.messages-list-item :deep(.v-ripple__container) {
  display: none;
}

.messages-list-item :deep(.v-list-item__prepend),
.messages-list-item :deep(.v-list-item__content) {
  position: relative;
  z-index: 1;
}

.messages-list-item :deep(.v-list-item__content) {
  min-width: 0;
}

.messages-list-item :deep(.v-list-item-title) {
  font-size: 0.875rem;
  line-height: 1.25;
}

.messages-list-item :deep(.v-list-item-subtitle) {
  display: block;
  -webkit-line-clamp: unset;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 2px;
  font-size: 0.75rem;
  line-height: 1.25;
}

.messages-time {
  font-size: 0.6875rem;
  line-height: 1.2;
  letter-spacing: 0.02em;
}

.messages-list-time {
  margin-top: 2px;
  text-align: left;
  white-space: nowrap;
}

.messages-read-pane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.messages-read-card {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.messages-thread-header {
  flex-shrink: 0;
  background: rgb(var(--v-theme-surface));
}

.messages-conversation {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.messages-empty {
  min-height: 480px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px 24px;
}

.messages-empty-mark {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  background: rgba(var(--v-theme-primary), 0.1);
}

.messages-thread {
  overflow: auto;
  flex: 1;
  min-height: 0;
  padding: 16px 16px 75px;
  margin-bottom: -56px;
}

.messages-letter {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.messages-letter:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.messages-letter-body {
  white-space: pre-wrap;
}

.messages-letter-closed {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 28px 20px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.04);
}

.messages-letter-open {
  min-width: 132px;
  height: 40px;
  padding-inline: 20px;
}

.messages-reply-closed {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  margin: 4px 16px 16px;
  padding: 20px 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.04);
}

.messages-reply-panel {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  background: rgb(var(--v-theme-surface));
}

.messages-reply-panel::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  height: 56px;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(var(--v-theme-surface), 0),
    rgb(var(--v-theme-surface))
  );
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 72%);
  mask-image: linear-gradient(to bottom, transparent, #000 72%);
}

.messages-attachment {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  font: inherit;
}

.messages-attachment:hover {
  background: rgba(var(--v-theme-primary), 0.04);
}

.messages-attachment-preview {
  overflow: hidden;
}

.messages-attachment-preview__content {
  min-height: min(70vh, 720px);
  background: rgba(var(--v-theme-on-surface), 0.03);
}

.messages-attachment-preview__frame {
  display: block;
  width: 100%;
  height: min(70vh, 720px);
  border: 0;
  background: #fff;
}

.messages-attachment-preview__image-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: min(70vh, 720px);
  padding: 20px;
}

.messages-attachment-preview__image {
  display: block;
  max-width: 100%;
  max-height: min(65vh, 680px);
  object-fit: contain;
}

@media (max-width: 959px) {
  .messages-shell {
    flex-direction: column;
  }

  .messages-list-pane {
    width: 100%;
  }

  .messages-shell {
    height: auto;
    min-height: 0;
  }

  .messages-list-pane,
  .messages-read-pane,
  .messages-read-card {
    height: auto;
  }

  .messages-list {
    flex: none;
    min-height: 280px;
  }

  .messages-list-scroll {
    min-height: 220px;
  }

  .messages-read-card {
    max-height: calc(100vh - 220px);
    min-height: 280px;
  }
}
</style>
