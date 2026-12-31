# Form UI/UX conventions (Vuetify 3)

Validasi form harus selaras dengan kontrak backend: field wajib, normalisasi, format, batas panjang, dan alur create/update yang setara. Backend tetap wajib menolak input tidak valid walaupun frontend dilewati; validasi frontend memberi umpan balik sebelum submit. Perbarui keduanya saat aturan berubah dan tinjau [audit validasi](../../web-be/docs/VALIDATION-AUDIT.md) untuk ketidaksesuaian yang diketahui.

This document describes field labels, validation, and submit behavior for create and update forms. Users, units, tenants, blogs, and role permissions use dedicated pages ([`UI-CONVENTIONS.md`](./UI-CONVENTIONS.md) §0c). Create, update, and view for the same resource use the same surface: a create dialog keeps update and view as dialogs, and a create page keeps update and view as pages. Record detail for users, units, tenants, and blogs is an infolist page, not a form. User role scope, blog category, and blog tag detail is a dialog on the list, with **`InfoList`** in one column. Dialogs that still edit a record (user role scopes) and profile / onboarding forms (`components/pages/profile/ProfileAccountTab.vue`, `pages/auth/complete-google-profile.vue`) follow the same validation rules. General dialog chrome (titles, footers, snackbars, copy language) remains in **[`UI-CONVENTIONS.md`](./UI-CONVENTIONS.md)**.

**Label placement:** use the **`label`** prop on **`v-text-field`**, **`v-textarea`**, **`v-select`**, and **`v-autocomplete`** (outlined floating label). Do **not** use a separate **`v-label`** above the control for these fields — see **§2** and **`components/forms/form-elements/custominput/InputRules.vue`** for the minimal pattern.

**Rich text editors:** enclose the toolbar and editable area in one outlined border matching form fields: 1px `rgb(var(--v-theme-inputBorder))`, 7px radius, primary focus border, and error-colored border for validation errors. Use the same `inputBorder` theme color for the toolbar divider. The blog TipTap implementation is `components/blogs/shared/BlogContentEditor.vue`; keep these styles scoped to the editor.

---

## 1. Goals

- **One obvious submit path:** Enter in a field can submit when the UX allows it; primary action is **Save** as a real **form submit**.
- **No errors on first paint:** empty dialog fields must **not** show rule errors until the user has interacted or submitted (see §5 **`validate-on`** on **`v-form`**). After that, validation follows input and blur (`input lazy` on the form). Losing focus on a field shows that field's rule error.
- **Server errors next to the form:** failed mutations on a dialog or a create page show next to the form so context is not lost. A failed **Save** on an update page opens a dialog with an error-colored header and shows the server message as returned.
- **No duplicate “required” UX:** avoid `:disabled="!field.trim()"` on Save; use **rules** + **`validate()`** instead.

---

## 2. Dialog layout order

Inside `v-card-text` with `class="pa-5"`:

1. **`v-alert`** (optional, only when there is a mutation error for **this** dialog) — see §6.
2. **`v-form`** wrapping all fields that participate in validation.

Field blocks use **`mb-3`**. Each labeled control:

- Put the human-readable name on the control itself: **`label="…"`** (e.g. `label="Email"`, `label="Parent unit"`). With **`variant="outlined"`**, Vuetify shows the standard floating label on the field border (same idea as **`InputRules.vue`** using **`label="Enter Email"`** on a **`v-text-field`**).
- **`v-text-field` / `v-textarea` / `v-select` / `v-autocomplete`**: align props order with existing CRUD pages: **`label`** (when applicable), **`color="primary"`**, **`variant="outlined"`**, **`density="compact"`**, **`hide-details="auto"`** (unless you intentionally need another density).
- **`v-switch`** continues to use its built-in **`label`** prop (unchanged).
- **Do not** add a separate **`v-label`** wrapper above text inputs, selects, textareas, or autocompletes — it duplicates the label and diverges from outlined-field UX.

### Where this pattern is applied (CRUD + profile)

| Area | File(s) |
|------|---------|
| Users create/update page | `pages/users/create.vue`, `pages/users/[id]/edit.vue`, `components/users/UserForm.vue` |
| Users move tenant page | `pages/users/[id]/move-tenant.vue`, `components/users/UserMoveTenantForm.vue` |
| Users list filter (label above the select; applies on change; placement and style in `UI-CONVENTIONS.md` §0e) | `pages/users/index.vue` |
| Units create/update page | `pages/units/create.vue`, `pages/units/[id]/edit.vue`, `components/units/UnitForm.vue` |
| Tenants create/update page | `pages/tenants/create.vue`, `pages/tenants/[id]/edit.vue`, `components/tenants/TenantForm.vue` |
| Posts create/update page | `pages/blog-posts/create.vue`, `pages/blog-posts/[id]/edit.vue`, `components/blog-posts/BlogPostForm.vue` |
| Blog pages create/update page | `pages/blog-pages/create.vue`, `pages/blog-pages/[id]/edit.vue`, `components/blog-pages/BlogPageForm.vue` |
| Categories and tags (create/update/view) | `pages/blog-categories/index.vue`, `pages/blog-tags/index.vue` |
| Role permissions page | `pages/roles/[id]/permissions.vue`, `components/roles/RolePermissionsForm.vue` |
| User role scopes (create/update) | `pages/user-role-scopes/index.vue` — **User — role** and **Unit** use `v-autocomplete` with server `search` |
| Messages compose / draft | `pages/messages/index.vue` — **To** is `v-autocomplete` with server `search`; **Subject** and **Message** use outlined labels; attachments use a paperclip icon |
| Messages reply | `pages/messages/index.vue` — **Reply** uses an outlined label and a required rule; attachments use a paperclip icon; there is no subject field |
| Profile — password + personal details | `components/pages/profile/ProfileAccountTab.vue` |
| Google SSO — complete profile | `pages/auth/complete-google-profile.vue` |
| Login | `components/auth/LoginForm.vue` |

**Role permissions** (`components/roles/RolePermissionsForm.vue`): checkboxes use **`v-checkbox`** with **`:label`** only; no separate **`v-label`**. Resource permissions, including `pages.*`, appear in the **Resources** tab. Keep the dedicated tabs for **Widgets** and **Other permissions**; there is no separate **Pages** tab. **Save** writes the active tenant. **Save for all tenants** asks for confirmation before writing every tenant. A successful save stays on the page and shows the success snackbar. A failed **Save** opens the error-header dialog. A failed **Save for all tenants** keeps the confirmation dialog open. A failed permission import shows the server message in the **Import permissions** dialog. A session with **`permissions.read`** and without superadmin sees the same checkboxes disabled and cannot save.

**Update pages** (`/users/:id/edit`, `/units/:id/edit`, `/tenants/:id/edit`, `/blog-posts/:id/edit`): a successful **Save** stays on the page, reloads the record, updates the **Cancel** baseline, and shows the success snackbar. A failed **Save** opens a dialog with an error-colored header; the body is the server message as returned. Field validation errors stay on the fields. Create pages still return to the list after a successful **Save**, and a failed create **Save** still uses the page alert.

**Posts form** (`components/blog-posts/BlogPostForm.vue`): **Title**, **Slug**, and **Content** are required. Empty **Title** shows **Title is required**. Empty **Slug** shows **Slug is required**. Empty **Content** shows **Content is required** under the TipTap editor. The error appears after the editor loses focus, and again on **Save**. **Slug** accepts only lowercase letters, numbers, and hyphens. **Scheduled** needs a publish date. The **Comments** control uses the same compact outlined switch as **Featured**, with **Yes** or **No**, and defaults to **Yes**. The form ends with **Images** and **SEO**. Each section uses **`components/common/EntityFormSectionHeader.vue`**: gradient divider, error-colored accent bar, bold title, and hint. The post image may stay empty. The form does not show a thumbnail or an SEO image. The post image box shows the size rule as a hint under the box: **JPEG or JPG, exactly 3840×2160. The post image is optional.** An empty image zone stays the full form column width and uses an elevated **Upload image** button. A filled preview keeps the original image size. The filled dashed frame wraps that preview. If the original width is wider than the form column, the preview and frame cap at 100% of that column and keep the image ratio. Do not enlarge the image to fill the column. A filled image shows elevated icon buttons for upload and delete in the filled frame's upper-right corner, inset from its edges. A chosen post image is checked as soon as it is chosen. It must be JPEG or JPG and exactly 3840×2160. A wrong format shows **Post image must be a JPEG or JPG file.** A wrong size shows **Post image must be exactly 3840x2160 pixels.** The rejected file is not kept. **Save** stores the master blog image in `blog_posts.imageUrl` and does not generate a thumbnail or other sizes. The form label stays **Post image**. Those sizes are queued from **Generate images** on the post view or the Posts list. Category and tag dialogs require **Name** and **Slug** with the same slug rule.

**Tenant site identity** (`components/tenants/TenantForm.vue`): **Name** and **Description** stay editable on update, including the default tenant. **Code** stays disabled after create. Use separate **Public site identity**, **Public contact**, **Brand assets**, and **Social media** sections. Keep square logo upload and optional horizontal logo upload inside **Brand assets** and tenant social inputs inside **Social media**. The tenant view uses the same section order and the same field placement: Description, Site description, and Public address span the full row; Code and Name, Site name, and social handles use half width; Public phone and Public email use one-third width. Tenant social fields use the same five platform handle rules, short examples, Font Awesome icons, and prefix divider as user author profile fields, but store tenant-level values (`siteInstagramHandle`, `siteXHandle`, `siteFacebookHandle`, `siteYouTubeHandle`, and `siteTikTokHandle`). The public branding query returns canonical URLs in typed `socialProfiles` entries (`platform`, `url`).

**Tenant site logo** (`components/tenants/TenantBrandLogoField.vue`): use the same dashed image zone chrome, empty-state layout, rounded preview tile, and elevated upload/delete actions as `BlogImageField.vue`. The empty zone stays the full form column width and uses the same minimum height, icon size, and **Upload logo** button as the post and page image box, with **No logo yet** and **You can leave this empty.** A filled preview keeps the original image size. The filled dashed frame wraps that preview. If the original width is wider than the form column, the preview and frame cap at 100% of that column and keep the image ratio. Do not enlarge the logo to fill the column. Anchor upload/delete actions to the upper-right corner of the filled dashed frame with an inset margin. Accept only PNG at exactly 512×512 px. The preview shows the PNG itself, including transparent areas. Do not paint a white plate behind the logo. Show the generated favicon rendition sizes under the field. Delete is staged until **Save**, then removes the logo and its generated favicon files; **Cancel** restores the loaded logo.

**Tenant site logo horizontal** (`components/tenants/TenantBrandLogoField.vue` with `variant="horizontal"`): place this field under the square logo in **Brand assets**. Use the same empty state, rounded tile, overlay actions, and native-size filled preview as the square logo. The empty zone stays the full form column width. A filled 1200×300 preview keeps its original size when that width fits, and otherwise caps at 100% of the form column while keeping the 4:1 ratio. Accept only PNG at exactly 1200×300 px. The horizontal logo is optional. The empty zone shows **No horizontal logo yet**, **You can leave this empty.**, and **Upload horizontal logo**. The preview shows the PNG itself, including transparent areas, and does not paint a white plate. Show the generated horizontal-logo sizes 320×80, 640×160, 960×240, and 1200×300 under the field. Delete is staged until **Save**, then removes the horizontal logo and its generated files; **Cancel** restores the loaded horizontal logo. A wrong format or size shows **Logo horizontal must be a PNG image exactly 1200×300 pixels.**

**Tenant view — Brand assets** (`components/tenants/TenantInfo.vue`): follow the Posts view **Images** tab with a visible 512×512 master-logo image card, a 1200×300 horizontal-logo card, a **Generated favicons** section, and a **Generated horizontal logos** section. Format each asset card header like generated image cards on Posts/Pages: put the asset label on the first line and its dimensions on the second (for example **Site logo** / **512×512**, **Site logo horizontal** / **1200×300**, **Favicon** / **32×32**, **Horizontal logo** / **320×80**). The master stage fills the inner card width; its height follows the centered square logo, with about 20px of vertical padding. Keep the square logo up to 280×280px and the horizontal logo up to 480px wide, and let both scale down on narrow screens. Favicon cards stay compact. Horizontal-logo rendition cards keep the 4:1 image. Master, horizontal-logo, favicon, and horizontal-rendition stages share the same neutral surface background regardless of their dimensions. The logo images sit on that stage without a white plate, border, or rounded mask, so a transparent PNG shows the stage through the empty pixels. Every stored brand image on the tenant view is clickable and opens the same full-screen image preview used on the Posts and Pages views: the square master logo, the horizontal master logo, each generated favicon, and each generated horizontal-logo size. Click, Enter, and Space open the preview. The cursor is `zoom-in`. The preview keeps **Details** and **Close**. **Details** shows the asset label and the stored width and height. A small favicon is enlarged in the overlay so the generated pixels stay visible. A generated horizontal-logo size is enlarged up to 960px wide so the 4:1 image stays readable. Close, the backdrop, or Escape closes the preview. A placeholder does not open the preview. Do not show an **Open logo** button or render S3 presigned URLs as text. Explain that favicon variants are generated automatically when the square logo is saved, and horizontal-logo variants when the horizontal logo is saved; there is no separate generate action. Keep the cards responsive.

**Public author social handles** (`components/users/UserForm.vue`, `components/pages/profile/ProfileAccountTab.vue`): Instagram, X, Facebook, YouTube, and TikTok accept a username or channel username instead of a full URL. Keep a short persistent hint with a platform-specific example under every field: Instagram, X, YouTube, and TikTok examples include `@`; Facebook does not. The X example is `@jhon_doe`. Users may include or omit `@`; preserve the entered form in the user record. Backend URL generation removes or adds `@` only as required by each platform's canonical profile URL. Keep platform-specific length/character validation and matching Font Awesome Brands SVG icons in the `prepend-inner` slot consistent in both forms. **Author profile URL** uses the same prefix slot and divider with a globe icon (`mdi-web`). Separate each prefix icon visually from editable text with a subtle vertical divider and spacing. On **Personal details**, place disabled **Username** and **Email** side by side, **First name** and **Last name** side by side on the next row, then **Phone**. Present the author fields under **`EntityFormSectionHeader`** titled **Public author profile** in the profile page and user create/update form. On the user view page, use the same section header above the author `InfoList`. The author profile field remains a URL. **Author bio** is an optional full-width textarea under the social fields, limited to 500 characters. Empty or whitespace-only bio is stored as empty. The user view shows **Author bio** and uses **—** when it is empty.

**Blog pages form** (`components/blog-pages/BlogPageForm.vue`): the page image uses the same `BlogImageField.vue` box as the post image, including the empty full-width zone and the native-size filled preview that caps at 100% of the form column. Use **`v-form validate-on="input lazy"`** with field rules so validation is visible on the field and blocks Save before a mutation is sent. **Title** is required and limited to 200 characters. **Slug** is required in this form, limited to 180 characters, and accepts lowercase letters, numbers, and hyphens. **Content** is required after TipTap text extraction and limited to 100000 characters; show its error below the editor. **SEO title** and **SEO description** are optional and limited to 200 and 300 characters. A **Scheduled** page needs a future publish date; show that form-level business error in the page alert. The backend still validates all values. Parent validity, hierarchy cycles, publish permission, and slug uniqueness depend on current data or user context and remain server checks; show those mutation errors in the page alert. The backend may derive a slug from the title if an API client omits it, while this UI keeps a generated slug in the required field. Under **Public site navigation**, place **Show in public navigation** and **Navigation order** on one row from the **`md`** breakpoint, each half width. **Show in public navigation** uses the same compact outlined switch as Unit **Active**: floating label, inset switch, and **Yes** or **No**. Disable that switch when the page has a parent. Keep **Navigation order** disabled until the switch is **Yes**. Below **`md`**, stack the two fields.

Posts and Pages SEO sections place **Generate SEO** just below the section header and above the SEO fields, aligned to the left. Show the button only when the user has **`ai.call`**. Disable it until title and TipTap content are present. It sends current unsaved values to the authenticated backend mutation and fills SEO title and description in the form; it must not save the Blog record. Keep generated values editable and let the normal **Save** action persist them. Show a loading state during generation and surface provider errors through the form error alert.

**Media Library** (`pages/media/index.vue`): New folder uses the standard primary header, outlined compact field, `validate-on="input lazy"`, and a separated Save / Close footer. Closing the form clears its validation state. Server errors close the dialog and appear in the standard error snackbar.

**Messages compose** (`pages/messages/index.vue`): the dialog uses form id **`message-compose-form`** and **`validate-on="input lazy"`**. **To**, **Subject**, and **Message** use **`color="primary"`**, outlined, compact, and **`hide-details="auto"`**. **To** keeps the selected recipient in the list. When the field text is that recipient's name, the recipient search stays empty so the list does not collapse. A typed full name still matches first and last name together. Empty **To** is rejected on the field with **Recipient is required**. Empty **Subject** shows **Subject is required**, and empty **Message** shows **Message is required**. Those errors appear when the field loses focus, while typing after that, and on **Send**. They stay on the fields. Subject longer than 200 characters shows **Subject must be at most 200 characters**. Message longer than 10000 characters shows **Message must be at most 10000 characters**. A new letter with a different subject opens a separate conversation. The same subject to the same recipient stays in the existing conversation. A successful **Save draft** or **Send** shows the standard top-right success snackbar. The compose dialog does not use `v-alert`. **Save draft** may keep an empty subject or body. **Send** is **`type="submit"`** with **`form="message-compose-form"`**, requires both subject and body, and uses `BrandTelegramIcon` (`tabler:brand-telegram`). **Save draft** stays a separate button and does not submit the form. Attachments are PDF, JPEG, or PNG, chosen from the paperclip icon.

**Messages reply** (`pages/messages/index.vue`): the reply form uses **`validate-on="input lazy"`**. **Reply** uses **`color="primary"`**, outlined, compact, and **`hide-details="auto"`**. Empty **Reply** is rejected on the field with **Reply is required** before the mutation. Reply longer than 10000 characters shows **Reply must be at most 10000 characters**. The form sends the thread id, recipient, body, and attachments. It does not send a subject. **Send** uses the same success tonal style as Compose **Send**, and `BrandTelegramIcon` (`tabler:brand-telegram`). Attachments are PDF, JPEG, or PNG, chosen from the paperclip icon.

**Login** (`components/auth/LoginForm.vue`): the form uses **`validate-on="input lazy"`**. Empty username or e-mail shows **Username or E-mail is required**. Empty password shows **Password is required**. Password shorter than 6 characters shows **Password must be at least 6 characters**, matching the backend login input. **Forgot Password?** appears below the password field, aligned right, and opens `/auth/Forgot-Password`.

**Forgot Password** (`pages/auth/Forgot-Password.vue`): use the same authentication card, left-side image, app-name heading, and university subheading as Login. Keep the reset email field outlined and compact with inline validation. The success alert reads **Password reset link will arrive shortly.** The success and error alerts are compact and tonal; success uses a green check icon. **Back to Login** returns to `/auth/login`.

**Reset password and account activation** (`components/auth/CompleteEmailAction.vue`): use **`v-form validate-on="input lazy"`** and run `validate()` before calling the mutation. Password must be 8–128 characters and include at least one number and one ASCII symbol, matching `AuthTokenPasswordInput` in the backend. Confirmation is required and must match. Both password fields have independent eye controls for showing or hiding input. Server and token errors use the compact tonal error alert above the inputs, matching login. Success uses a compact tonal green alert with a check icon. Keep backend validation active and display server errors for token and business-rule failures. Both pages use the same authentication card. Their headings are compact: **Reset Password** and **Activate Account**. Activation asks the user to set their first password while activating the account.

**User create email** (`components/users/UserForm.vue`): email longer than 255 characters shows **Email must be at most 255 characters**.

**Unit description** (`components/units/UnitForm.vue`): description is optional and has no frontend max length, matching the backend text column.

**Personal details** (`components/pages/profile/ProfileAccountTab.vue`): the form id is **`profile-personal-details-form`**. **Save** is **`type="submit"`** with that form id. Phone required state comes from rules only.

---

## 3. `v-form` wiring

- Give the form a **stable `id`**, e.g. `create-user-form`, `edit-unit-form` (unique per page).
- Set **`validate-on="input lazy"`** on **`v-form`** so child inputs inherit it (Vuetify 3 `useValidation`): **lazy** skips the initial `validate()` on mount, while **input** re-validates as the user types once the field is no longer pristine. In Vuetify 3, **input** also validates when the field loses focus. Do **not** rely on the legacy **`lazy-validation`** attribute on `v-form` alone — prefer this explicit prop (see §5).
- **`ref`** on the form for programmatic validation (TypeScript-friendly shape used in the codebase):

```ts
const createEntityFormRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null);
```

- **`@submit.prevent="submitCreate"`** (or `submitEdit`) on **`v-form`** so submit is centralized.

Example opening tag:

```vue
<v-form
  id="create-user-form"
  ref="createUserFormRef"
  validate-on="input lazy"
  @submit.prevent="submitCreate"
>
```

---

## 4. Save button (footer)

- **Do not** use `@click="submitCreate"` on Save for the main create/update flow.
- Use **`type="submit"`** and **`form="<same id as v-form>"`** so the button lives in **`v-card-actions`** but still submits the form (matches Users).

```vue
<v-btn
  color="success"
  variant="tonal"
  class="px-4 rounded-pill"
  type="submit"
  form="create-user-form"
  :loading="actionLoading"
>
  Save
</v-btn>
```

- **Do not** disable Save solely because required strings are empty; invalid submit runs **`validate()`** and surfaces field errors.
- **`:loading="actionLoading"`** on Save is enough to block double-submit during the mutation.

---

## 5. Validation rules and field props

### Rules

- Define **arrays of validator functions** (return `true` or an error **string** in English).
- **Trim** in rules when checking “required” or length, e.g. `String(v || "").trim()`.
- **Max lengths** (and formats) should match **backend / DB** (`varchar` length, DTO, entity). Prefer reading the canonical limit from the backend entity or migration when adding a new resource.

### When validation runs (`validate-on`)

- **On the `v-form`:** use **`validate-on="input lazy"`** once per form. Fields inside the form **inherit** this unless they set their own `validate-on`. **lazy** keeps the first paint free of rule errors. After the user focuses a field and leaves it, that field validates. Typing then re-validates the same field. Submit still validates the whole form.
- **Do not** put **`validate-on="input eager"`** on individual fields in these dialogs. In Vuetify 3, **eager** causes **`validate()` to run on mount** when combined with the default non-lazy behavior, so users see “required” / rule errors as soon as the dialog opens.
- **Do not** add **`validate-on`** on each field when the form already has **`input lazy`** — inheritance keeps markup short and behavior consistent.
- **`hide-details="auto"`** so rule messages and hints share the details slot cleanly.

### Profile / password forms

- Same pattern: **`validate-on="input lazy"`** on the `v-form` (e.g. change password block in **`ProfileAccountTab.vue`**, **`complete-google-profile.vue`**). Avoid **`input eager`** on password policy fields for the same mount-validation reason.
- On **Personal details**, Username and Email are **`disabled`**, matching username and email on **`/users/:id/edit`**. Save still sends only first name, last name, and phone. **Save** submits **`profile-personal-details-form`**. Onboarding on **`complete-google-profile.vue`** still edits username.

### Hints

- Use **`hint`** + **`persistent-hint`** when it helps: max length, optional vs required, format (e.g. username characters), uniqueness notes (“unique per tenant”), or short UX guidance (e.g. “leave empty for a root unit”).
- Keep hint copy **short** and in **English** (same global rule as `UI-CONVENTIONS.md`).

### `required` attribute

- Prefer **rules** for required state; avoid redundant **`required`** on inputs if rules already express it (keeps a single source of truth).
- On **`/users/create`** and **`/users/:id/edit`**, Roles may be left empty. On **`/users/:id/move-tenant`**, Roles cannot be empty. The field hint is “Select at least one role.” Save stops until at least one role is selected. Layout details stay in **`UI-CONVENTIONS.md`**.
- On **`/users/:id/move-tenant`**, Destination tenant lists only tenants the selected user does not already belong to.

---

## 6. In-dialog mutation errors

Use a **dedicated `ref` string** cleared when opening the dialog or starting submit, set in **`catch`** on create/update:

- **Users** (`pages/users/index.vue`): shared **`actionError`** with `v-if` scoped to the open dialog, e.g. `actionError && createDialog`.
- **Units / Tenants**: **`unitFormError`**, **`tenantFormError`** with the same pattern.

**Alert** markup (consistent tone):

```vue
<v-alert
  v-if="entityFormError && createDialog"
  type="error"
  variant="tonal"
  density="compact"
  class="mb-4"
  rounded="md"
>
  {{ entityFormError }}
</v-alert>
```

- Set message to **`error?.message`** from the API when useful, with a **short English fallback** if missing:  
  `entityFormError.value = error?.message || "Failed to create …";`
- **Do not** translate backend messages; pass them through as returned (see `UI-CONVENTIONS.md` §0).

**When to use the error snackbar instead:** actions **outside** a single form dialog (failed list load, restore, impersonation, failed “load for edit”, etc.) keep using **`showErrorSnack`** / **`UI-CONVENTIONS.md` §3b** as today.

---

## 7. Submit handler pattern

```ts
const submitCreate = async () => {
  entityFormError.value = "";
  const form = createEntityFormRef.value;
  if (form) {
    const { valid } = await form.validate();
    if (!valid) return;
  }
  actionLoading.value = true;
  try {
    // mutation …
    createDialog.value = false;
    // success snackbar + reload list
  } catch (error: any) {
    entityFormError.value = error?.message || "Failed to create …";
  } finally {
    actionLoading.value = false;
  }
};
```

- Clear **`entityFormError`** at the **start** of submit (and when **opening** create / **loading** edit) so stale errors disappear.
- **`edit`** uses the same pattern with **`editEntityFormRef`** and **`editDialog`** for the alert `v-if`.

---

## 8. Naming checklist

| Concept | Suggested naming |
|--------|-------------------|
| Create form ref | `create<Entity>FormRef` |
| Edit form ref | `edit<Entity>FormRef` |
| Dialog-scoped mutation error | `<entity>FormError` or page-level `actionError` if one ref serves multiple dialogs **with explicit `v-if` per dialog** |
| Rule arrays | `<field>Rules` (e.g. `tenantCodeRules`) |

---

## 9. Reference files

| Pattern | File |
|--------|------|
| Shared `actionError`, list + dialogs, outlined **`label`** on fields | `pages/users/index.vue` |
| Dedicated form error, parent autocomplete hints | `components/units/UnitForm.vue` |
| Dedicated form error, optional varchar fields | `components/tenants/TenantForm.vue` |
| User role scope dialogs | `pages/user-role-scopes/index.vue` |
| `validate-on="input lazy"` on form (password + personal details), **`label`** on fields | `components/pages/profile/ProfileAccountTab.vue` |
| Onboarding form (`validate-on="input lazy"`), **`label`** on fields | `pages/auth/complete-google-profile.vue` |
| Minimal outlined field + **`label`** + **`hide-details="auto"`** | `components/forms/form-elements/custominput/InputRules.vue` |

---

*Last aligned: users, units, tenants, and role permissions are pages. User role scope dialogs, profile/onboarding, login, and Messages compose/reply use **`validate-on="input lazy"`** on `v-form`, **no per-field `input eager`**, and **field `label` instead of separate `v-label`**. Compose **Send** and Personal details **Save** submit their forms. For page layout and dialog footers, use **`UI-CONVENTIONS.md`**.*
