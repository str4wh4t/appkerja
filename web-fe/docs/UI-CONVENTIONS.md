# UI conventions — Forms, buttons, snackbars, copy

This document locks **Vuetify 3** patterns used on CRUD pages (reference: `pages/users/index.vue`, `pages/roles/index.vue`, `pages/units/index.vue`, `pages/tenants/index.vue`) so layout and behavior stay consistent when adding features. Later work follows these rules. When a lasting frontend behavior changes, update this file in the same turn. The same **Close** styling is applied to Spike template demos that still use text dismiss buttons under `components/ui-components/dialogs/` and sample app widgets (`components/apps/notes`, `components/apps/kanban`) so examples match production CRUD.

---

## 0. Language and user-facing copy

- **UI language:** All user-visible strings in the app (labels, buttons, placeholders, empty states, dialog titles/bodies, **FE** success messages, and **FE** fallback errors) are **English**.
- Application branding uses the public runtime config value `APP_NAME`. Reusable UI and auth copy must read that value instead of hardcoding a product name; `BlackPearl` is only the local fallback.
- **Backend / API messages:** Text coming from the server (`error?.message`, GraphQL `errors[].message`, etc.) is shown **as returned** — do **not** translate or rewrite BE copy in the frontend.
- **Dismiss (`Close` / `Close Dialog`) buttons:** Always **`color="secondary"`** + **`variant="tonal"`** + **`class="px-4 rounded-pill"`** when those classes are used on CRUD modals (see §2). Do **not** use `color="error"` or `color="primary"` for dismiss-only actions — reserve **`error`** for destructive confirms (e.g. **Force Delete**). Icon-only dismiss (e.g. `mdi-close` in template tables) may stay `variant="text"` without a semantic color; this rule targets **labeled Close** buttons in dialogs.
- **Force delete:** Use the exact label **`Force Delete`** for the destructive action and dialog title (aligned with backend docs `FORCE-DELETE-POLICY.md`). Do **not** use wording like “permanent delete” / “hapus permanen” in the UI.
- **Soft delete confirmation dialogs:** Use **`Delete {Entity}`** as the dialog title and **`Delete`** for the confirm button (soft delete). Dismiss with **`Close`** (same as create/edit forms).
- **Delete confirmation details:** Every Delete and Force Delete confirmation uses the exact question **“Are you sure you want to delete this item?”**, followed by the reusable **`components/common/DeleteRecordSummary.vue`** panel. Show only the single most useful identity field for the record (for example Username, Code, Title, or Name), as regular-weight, normal-sized **`Field: value`** text; show **`—`** when the value is missing. Use a subtle danger background, thin square danger border, and no rounded corners. Force Delete dialogs keep their additional explanation about permanent removal and database references.
- For category and tag Delete, show the consequence of permanent deletion below the summary as small bold danger-colored text prefixed with `*`. Category text explains reassignment of posts and children; tag text explains removal from posts.
- **Force Delete dialog footer:** Use **`Close`** for dismiss — **not** “Cancel”. Footer layout and button order must match the soft-delete confirm dialogs and §2: **`v-spacer`** → primary **`Force Delete`** → **`Close`** (far right). **`Close`** uses **`color="secondary"`** (see §2, §7).

---

## 0a. Button chrome

Global button edges live in `assets/scss/components/_VButtons.scss` (imported from `style.scss`). Vuetify defaults stay `rounded: "md"`, capitalized labels, and `letter-spacing: 0`.

- **Tonal** and **outlined** buttons use a **1px** border in `currentColor`.
- **Flat** and **elevated** buttons use a **1px** edge (`rgba(0, 0, 0, 0.28)` in the light theme, `rgba(255, 255, 255, 0.32)` in the dark theme).
- Icon buttons stay fully round. The blog content editor toolbar does not use those icon buttons. It uses the same Spike editor menu items as **`/forms/editor`**.
- A circular **tonal** icon button already has the **1px** `currentColor` edge from this chrome. An icon-only dismiss on that button uses one glyph, such as **`mdi-close`**. Do not put a second circled icon on that button.
- Elevated buttons do not add a hover shadow.
- Do not change button **position** or **label** on a page only to match this chrome. Apply the edge style and keep the page’s existing order.

Chip and badge edges live in `assets/scss/components/_VChip.scss`.

- **Tonal** and **outlined** chips use a **1px** border in `currentColor`. The navbar **Impersonating** chip is a warning tonal chip with that edge, an incognito icon, and the label **Impersonating**.
- **Flat** and **elevated** chips use a **1px** edge (`rgba(0, 0, 0, 0.28)` in the light theme, `rgba(255, 255, 255, 0.32)` in the dark theme).
- Count badges use the same light or dark edge.

## 0b. List card header

CRUD list cards (Users, Roles, User role scopes, Units, Tenants, Posts, Pages, categories, tags, Contact submissions, Job queues, Logs) put the title block in its own bar with **`pa-6 border-b`**, then the table or body in **`v-card-text`**.

- Title: **`text-h4 font-weight-bold mb-1`**.
- Subtitle: **`text-subtitle-1 text-medium-emphasis mb-0`**.
- Job queues and Logs use the same title-only header as Users. The logs File select sits above the table. Level, Search, and Refresh sit in the logs table toolbar, with **Level** before Search. The Queue select and Refresh sit together above the Job queues summary cards; below 960px the Queue select is full width of the card content. **Clear all history** sits after the State filter in the History toolbar and opens a confirmation naming the selected Queue and stating that all completed and failed jobs will be cleared, regardless of the filter. Both sidebar items sit in the **System** section, after Tenancy, and are shown only for a superadmin membership. The section label is rendered in uppercase.

A card inside a page card uses **`variant="outlined"`** (1px `borderColor`, no elevation shadow). The page card stays **`elevation="10"`**. Profile sections, the Job queues summary cards, and the Logs file summary cards follow this. Do not nest another **`elevation="10"`** card inside the page card.

## 0c. Create and update pages

Create, update, and view for the same resource use the same surface. If create is a dialog on the list, update and view are also dialogs on the list. If create is its own page, update and view are also their own pages. Follow this rule when adding a resource later. Delete, force delete, and restore stay confirmation dialogs on the list.

Users, units, and tenants create and update are full pages, not dialogs. Roles have no create or update screen. Assigning permissions for a role is a page, not a dialog. View for users, units, and tenants is an infolist page. User role scope create, update, and view stay in dialogs on the list. Messages live on **`/messages`**. Compose and draft edit are dialogs on that page, and the conversation opens on the same page. The view dialog shows **`InfoList`** in one column. The list and view load `userRoleScopesFindAllPaginated` and `userRoleScopesFindOne`, which need **`user_role_scopes.read`**. Opening create or update loads the **User — role** dropdown from **`userRolesFindAllPaginated`**, which needs **`user_roles.read`**. That read permission is assigned by hand. A role with scope create or update and without **`user_roles.read`** can still open the list and view; the dropdown load then fails with the server permission message. **User — role** and **Unit** are **`v-autocomplete`** fields. Typing sends **`search`** to **`userRolesFindAllPaginated`** or **`unitsFindAllPaginated`**. The first page loads 100 rows. The selected value stays in the list when a later search does not return it. **User — role** search matches username, email, role name, and role code. **Unit** search matches code, name, and description. **Scope type** stays a **`v-select`**.

Shared page layout:

- There is no separate page-title card above the form.
- Card header: title and subtitle on the left, breadcrumb on the right, **`border-b`** under the header. Divider is **`/`**.
- Footer, left to right: **Back** (returns to the list), spacer, **Save**, then **Cancel**. The users edit page also places **Reset Password** between **Save** and **Cancel**.
- An update page whose resource has a view places **View** after **Save**, and after **Reset Password** on the users edit page, then **Cancel**. **View** is an info tonal pill with **`mdi-eye`**. It opens the saved record: **`/users/:id`**, **`/units/:id`**, **`/tenants/:id`**, or **`/blog-posts/:id`**. It shows only when the user has the matching **`read`** permission. A create page has no **View**. **View** opens the saved record and does not save unsaved changes.
- An update dialog whose resource has a view dialog places **View** between **Save** and **Close**. **View** closes the update dialog and opens the view dialog for that saved record. This applies to user role scopes, categories, and tags. A create dialog has no **View**.
- **Cancel** restores the values loaded for that page. It does not leave the page. **Back** returns to the list and restores the stored list state.
- A successful **Save** on a create page returns to the list and shows the success notice there. A successful **Save** on an update page stays on that page, reloads the record, updates the **Cancel** baseline, and shows the success snackbar on the update page.
- Field validation errors stay on the fields. A failed create **Save** keeps the error in the page alert. A failed update **Save** opens a dialog whose header uses the error color; the body shows the server message as returned, and **Close** dismisses it. Load and permission errors on the form page stay in the page alert. Create, move tenant, and the permission **Import** dialog keep their current error placement.
- A named section inside a create or update form uses **`components/common/EntityFormSectionHeader.vue`**. Do not rebuild that header with a plain heading and a local border. The header shows a gradient divider, a 3px error-colored accent bar, a bold title at **`1.15rem`**, and an optional hint under the title. The blog form uses it for **Images** and **SEO**. The blog **Images** tab uses it for **Generated Images**. Tenant view uses it for **Public site identity**, **Public contact**, **Brand assets**, and **Social media** to match the tenant form; its core tenant fields stay outside the named sections. Each named section on the tenant view sits **24px** below the preceding fields, the same **`mt-6`** gap used before **Public author profile** on the user view. Other view pages keep the **`InfoList`** section title.

**Users** — The list shows an **Email verified** column as plain **Verified** or **Not verified** text, without a badge or chip. **Resend Activation** is available in the user view only while email is not verified; the backend checks this state again. **`/users/create`** and **`/users/:id/edit`** both render **`components/users/UserForm.vue`**. Breadcrumb: **Users / Create** or **Users / Update**. Create subtitle: “Add a user in the active tenant and assign roles.” Update subtitle: “Update this user's name, phone, status, and roles.” Username and email are editable only on create. Update calls **`updateUserById`**, then **`assignUserRolesById`**. Opening **`/users/:id/edit`** for the signed-in user goes to **`/account/profile`**. The **Admin** role appears in the role field only for a superadmin membership. If the record already has that role and the editor is not a superadmin, the field leaves it in place and shows that only a superadmin can change it. Create and update may both leave Roles empty. Reset password calls **`resetUserPasswordById`**. A successful create **Save** returns to **`/users`**. A successful update **Save** stays on **`/users/:id/edit`**, reloads the user, and shows **User has been updated.** A failed update **Save** opens the error-header dialog. List return uses **`blackpearl:users-list`**, **`blackpearl:users-list-pending`**, and **`blackpearl:users-notice`**. Delete, force delete, and impersonate stay on the list. Impersonate remains **`usersImpersonate(targetUserId)`**. The list hides it on the signed-in user's row and while the JWT already has **`impersonatedByUserId`**.

**Move tenant** — **`/users/:id/move-tenant`** renders **`components/users/UserMoveTenantForm.vue`**. Breadcrumb: **Users / Move tenant**. Subtitle: “Move this user to another tenant and assign starting roles.” The user being moved is shown in an outlined inner card with **`components/common/InfoList.vue`**: **Account** first (Username, Email, Full name, Phone, Status), then **Roles** chips below it. Those values are read-only text, not disabled inputs. Fields: Destination tenant and Roles share one row from the **`md`** breakpoint, each half width. Destination tenant lists only tenants the selected user does not already belong to. The active tenant is already one of those memberships, so it is omitted too. The form stays visible when that list is empty. Roles is required: Save is blocked until at least one role is selected, and the field hint says “Select at least one role.” More than one role may be selected. **Remove current tenant** (Yes by default) sits below them. The hint under that switch says the user leaves the current tenant, or that the user keeps the current tenant and is also added to the destination. Footer: **Back**, **Save**, **Cancel**. **Save** calls **`usersMoveTenant`**. Only an active superadmin role can open the page. The list and the user view show **Move tenant** only for that permission set, and hide it on the signed-in user's row and on a trashed record. Opening the page for the signed-in user goes to **`/account/profile`**.

**Units** — **`/units/create`** and **`/units/:id/edit`**, both render **`components/units/UnitForm.vue`**. Breadcrumb: **Units / Create** or **Units / Update**. Create subtitle: “Add a unit in the active tenant. Code is unique within the tenant.” Update subtitle: “Update this unit's code, name, parent, and active state.” Fields are code, name, description, parent, and active. Code allows letters, numbers, `.`, and `-` only, with no spaces. The Active control is an outlined field the same height as a compact input: floating label **Active**, a compact inset switch, and the state **Yes** or **No**. Styles live in **`assets/scss/components/_VSwitch.scss`** (classes **`form-switch-fieldset`** and **`form-switch-fieldset--compact`**). Create calls **`createUnit`**. Update calls **`updateUnitById`** and may clear the parent. A successful create **Save** returns to **`/units`**. A successful update **Save** stays on **`/units/:id/edit`**, reloads the unit, and shows **Unit has been updated.** A failed update **Save** opens the error-header dialog. List return uses **`blackpearl:units-list`**, **`blackpearl:units-list-pending`**, and **`blackpearl:units-notice`**. Delete, force delete, and restore stay on the list.

**Categories** — Each tenant has one mandatory **Articles** category (`slug: articles`, `isDefault: true`). It is the fallback for posts and cannot be updated or deleted. The `articles` slug is reserved and cannot be assigned to an ordinary category. The backend enforces these rules even if a request bypasses the UI. The required category is ensured by the startup seeder regardless of **`RUN_BLOG_SEEDERS`**, and is created with a new tenant.

**Posts** — Sidebar labels: **Posts**, **Categories**, and **Tags** under **Blog**. **Media library** is under its own **Media** section and requires **`media.read`**. **`/blog-posts/create`** and **`/blog-posts/:id/edit`**, both render **`components/blog-posts/BlogPostForm.vue`**. Breadcrumb: **Posts / Create** or **Posts / Update**. The content uses TipTap in **`components/blogs/shared/BlogContentEditor.vue`**. The stored value is TipTap JSON in **`blog_posts.content`**. GraphQL sends **`content`** as **`String`**. The admin view converts that JSON to HTML for display. Older HTML content still opens in the editor and on the view page, and the next **Save** stores JSON. The toolbar uses the same Spike editor menu as **`/forms/editor`**: remix icons, **28px** items with a **0.4rem** corner, and a solid primary fill with a white icon when a command is active or hovered. The commands are bold, italic, strike, heading 2, heading 3, paragraph, bullet list, ordered list, blockquote, horizontal rule, link, remove link, hard break, clear format, undo, and redo. Heading 1, code, highlight, task list, and code block stay off this toolbar because post content does not store them. The Spike editor page itself is unchanged. Other icon buttons in the app stay fully round. An empty editor shows **Write the content**. Empty **Content** shows **Content is required** under the editor. A link accepts `https`, `http`, or `mailto`. The form ends with two sections, **Images** and **SEO**. Each section uses **`components/common/EntityFormSectionHeader.vue`**. **Images** holds the blog image. The post image is the master image. **SEO** holds **SEO title** and **SEO description**. The form does not show a thumbnail or an SEO image. The blog image uses **`components/blogs/shared/BlogImageField.vue`**, styled like the LLI product gallery. The post image box shows the hint **JPEG or JPG, exactly 3840×2160. The blog image is optional.** under the box. The form does not show an info alert for that rule. An empty zone is dashed and shows **No image yet**, **You can leave this empty.**, and an elevated info **Upload image** button with **`mdi-upload`**. A filled zone shows the image at the 3840×2160 ratio, with elevated icon buttons on the image: info **Upload image** to choose another file, and error delete. Those image buttons use **`variant="elevated"`**, not the page tonal pill. Footer **Save** and **Cancel** stay tonal pills. Dropping a file onto the zone uses the same check as **Upload image**. A chosen file is checked immediately. Delete on a pending file clears that selection and restores the saved preview. Deleting a saved image marks it for removal; the server changes only on Save. Saving a replacement or removal clears all generated images, which must be generated again. The post image may stay empty. If a file is chosen, it must be JPEG or JPG and exactly **3840×2160**. PNG is rejected. The size rule is the hint under the blog image box. **Save** stores the master blog image only. It does not create a thumbnail or other derived sizes. View is **`/blog-posts/:id`** with tabs **Content**, **Meta**, and **Images**. **Content** opens first. **Meta** shows the field list. **Images** shows the blog image and, after generation, YouTube **1280×720**, Cover **1200×630** (the `seo` image), thumbnail **600×315**, Instagram square **1080×1080**, Instagram portrait **1080×1350**, and Story, Reels, and TikTok **1080×1920**. The view has no **Download** button. The master URL is GraphQL `imageUrl`, stored in `blog_posts.imageUrl`. The label is **Post image**. **Generate images** needs **`blog_posts.update`** and a saved blog image. It queues a background job and does not wait for the files. While the job is queued or running, **Generate images** stays disabled and the derived images use a skeleton. A failed job shows its message in the error alert. The Posts list can select rows and queue **Generate images** for the selection. The row menu also has **Generate images**. A post without a post image, or one already queued or running, is skipped. Status **Scheduled**, **Published**, and **Archived** need **`blog_posts.publish`**. The **Featured** control uses the same compact outlined switch as Unit **Active**: floating label, inset switch, and **Yes** or **No**. It sits on the same row as **Status** and **Publish date**, aligned to the top of those compact fields. A successful create **Save** returns to **`/blog-posts`**. A successful update **Save** stays on **`/blog-posts/:id/edit`**, reloads the article, and shows **Post has been updated.** List return uses **`blackpearl:blogs-list`**, **`blackpearl:blogs-list-pending`**, and **`blackpearl:blogs-notice`**. blog pages open when **`blogPostsFindAccess`** confirms a valid active tenant. Blog, page, category, and tag data are scoped to that tenant; each sidebar item and API operation still requires its matching permission. categories and tags use list dialogs for create, update, and view, matching user role scopes. The Posts list keeps **Title** after **Actions**. The Title cell shows the title only. It does not show a thumbnail. With **`blog_posts.update`**, the active list also has a selection column for **Generate images**. The toolbar button stays disabled until at least one row is selected. The filter stays before Search, and Search stays before **Generate images** and **Create Post**.

**Pages** — **`/blog-pages`**, **`/blog-pages/create`**, **`/blog-pages/:id`**, and **`/blog-pages/:id/edit`** are a separate Blog resource, using **`components/blog-pages/BlogPageList.vue`**, **`components/blog-pages/BlogPageForm.vue`**, and **`components/blog-pages/BlogPageInfo.vue`**. The list stays in table mode and follows the Posts table layout: title header, centered **All / Trashed** toggle, bordered table, filter then Search in the table toolbar, and the same pagination footer. Filter placement and style follow **§0e**. Do not add the Posts grid toggle or card layout to Pages. The view follows **`BlogPostInfo.vue`**: shared header and breadcrumb, **Content / Meta / Images** tabs, **`InfoList`** metadata, image preview, and footer actions. **Meta** shows Title, Slug, Path, Parent page, Status, Show in public navigation, Navigation order, Author, Image alt text, Publish date, SEO title, SEO description, Created, and Updated. **Show in public navigation** is **Yes** or **No**, with **Yes** in the success color. The rendered page body uses the same bordered preview, padding, and heading/list/quote/link spacing as the blog body. The Content tab shows the generated **Cover** (1200×630) above page content; if absent, show **No cover yet** and the Generate images action when a page image exists and the user has **`blog_pages.update`**. The Images tab shows the master page image and all six generated variants in bordered cards, with the same queue button, running skeleton, failure alert, and full-screen image preview/details as Posts. Replacing or removing the master clears generated variants and resets generation state. Keep only page-relevant fields and actions; Pages have no tags or featured state. Forms reuse the Blog TipTap editor and JPEG image picker/3840×2160 rule. Pages have title, slug, parent, content, status, publish date, optional image, and SEO fields. Under **Public site navigation**, **Show in public navigation** and **Navigation order** share one row from the **`md`** breakpoint. **Show in public navigation** uses the same compact outlined switch as Unit **Active**, with **Yes** or **No**. The displayed path is the slug path through its parents. The list supports search, status, pagination, and All/Trashed scopes. List columns are **Actions**, **Title**, **Path**, **Parent**, **Status**, **Show in navigation**, **Navigation order**, and **Published**. **Show in navigation** is plain **Yes** or **No**, with **Yes** in the success color, matching the Posts **Featured** cell. **Navigation order** shows the stored integer. Both columns are display-only and not sortable. A page with active children cannot be trashed; restore requires an active parent. Publish and Unpublish require **`blog_pages.publish`**; content edits and image generation require **`blog_pages.update`**. Blog access follows the active tenant. Data stays tenant-scoped and each operation requires the matching permission.

The **Generated Images** section on both post and page views uses **`EntityFormSectionHeader`** with the subtitle **“Variants generated from the master image for common layouts and social platforms.”**

**Comments** — **`/blog-post-comments`** lists post comments for the active tenant. The list follows the Pages table layout: title header, centered **All / Trash** toggle (default **All**), bordered table, Status filter then Search in the table toolbar, Actions first, and the same pagination footer. Filter placement and style follow **§0e**. The Status filter is **Pending** or **Approved**, applied immediately, with **Reset**. An empty Status filter shows every status. Author opens **`/blog-post-comments/:id`**. The view uses the shared header and breadcrumb, **`InfoList`** (Author, Email, IP address, Post, Status, Depth, In reply to, Date), and the comment body as plain text. Footer: **Back**, **Approve** or **Unapprove** with `blog_post_comments.approve`, **Save** with `blog_post_comments.update`, and **Send reply** with `blog_post_comments.reply` when the comment is approved. Delete, restore, and Force Delete stay on the list. Opening the view marks that comment’s bell notification read for the current user and refreshes the bell. The Posts form **Comments** switch uses the same compact outlined switch as **Featured**, with **Yes** or **No**, default **Yes**. Post **Meta** shows **Comments** as **Yes** or **No**.

**Contact submissions** — **`/contact-submissions`** lists public Contact Us messages for the active tenant. The list follows the Pages table layout: title header, bordered table, Search in the table toolbar, Actions first, and the same pagination footer. There is no create action and no All/Trashed toggle. Subject opens **`/contact-submissions/:id`**. Delete is a confirmation dialog on the list and permanently removes the submission. The view uses the shared header and breadcrumb, **`InfoList`**, the message body, an optional attachment link, and a Reply field. Footer: **Back**, then **Send reply** when the user has **`contact_submissions.reply`**. Delete stays on the list. Opening the view marks that submission’s bell notification read for the current user and refreshes the bell.

**Tenants** — **`/tenants/create`** and **`/tenants/:id/edit`**, both render **`components/tenants/TenantForm.vue`**. Breadcrumb: **Tenants / Create** or **Tenants / Update**. The form and infolist view use matching named sections: **Public site identity**, **Public contact**, **Brand assets**, and **Social media**. Core tenant fields stay outside those named sections. Create subtitle: “Add a tenant. Code is unique in the system.” Update subtitle: “Update this tenant's name, description, and public site identity. Tenant code is immutable.” Fields are code, name, description, site name, site description, public phone, public email, public address, square logo upload, favicon renditions, optional horizontal logo upload, generated horizontal-logo sizes, and per-platform tenant social handles. The tenants list shows **Public address** from `publicContactAddress`. The tenant view shows **Public phone**, **Public email**, and **Public address** in the **Public contact** section. Code allows letters, numbers, `.`, and `-` only, with no spaces. Create calls **`createTenant`**. Update calls **`updateTenantById`**. A successful create **Save** returns to **`/tenants`**. A successful update **Save** stays on **`/tenants/:id/edit`**, reloads the tenant, and shows **Tenant has been updated.** A failed update **Save** opens the error-header dialog. List return uses **`blackpearl:tenants-list`**, **`blackpearl:tenants-list-pending`**, and **`blackpearl:tenants-notice`** (the list stores the All/Trashed scope). The tenant with code **`default`** can be updated, including **Name** and **Description**. Its **Code** stays disabled on update. Delete and Force Delete stay hidden for that tenant. The development seeder rewrites the default tenant name and description whenever it runs, so a container restart that runs seeders restores those two values. Delete, force delete, and restore stay on the list.

**Role permissions** — **`/roles/:id/permissions`** renders **`components/roles/RolePermissionsForm.vue`**. A superadmin session opens it as **Assign permissions**. A session with **`permissions.read`** opens it as **View permissions**: checkboxes stay disabled, and **Export**, **Import**, **Save**, **Save for all tenants**, and **Cancel** stay hidden. The Roles sidebar item is shown for **`roles.read`** or **`permissions.read`**. The list action menu opens this page. The catalog comes from **`permissionsFindAll`** (no `roles` field on **`Permission`**). Checked ids come from **`rolesFindOne.permissions`**. **Save** calls **`rolesAssignPermissions`**, which writes the permission set for that role on the active tenant only. **Save for all tenants** opens a confirmation dialog, then calls **`rolesAssignPermissionsForAllTenants`**, which writes the same set on every tenant. **Export** and **Import** on this page use **`rolesExportRolePermissions`** and **`rolesImportRolePermissions`** for that role on the active tenant. After a successful import, the checks reload from **`rolesFindOne`** and a success snackbar says the permissions were imported for the active tenant. A successful **Export** on this page also shows a success snackbar. If import fails, the **Import permissions** dialog stays open and shows the server message inside the dialog. Footer, left to right: **Back**, spacer, **Export**, **Import**, **Save**, **Save for all tenants**, then **Cancel**. **Cancel** restores the loaded checks. A successful **Save** or **Save for all tenants** stays on the page, reloads the checks, updates the **Cancel** baseline, and shows the success snackbar. A failed **Save** opens the error-header dialog. A failed **Save for all tenants** keeps the confirmation dialog open and shows the server message inside it. **Back** returns to **`/roles`**. The catalog includes **`permissions.read`**, shown as **Read** on the **Permissions** card. The **User roles** card shows only **Read**. There is no create, update, or delete permission for that resource. The Roles list shows **Export** and **Import** in the table toolbar only for a superadmin session. A session with **`permissions.read`** and without superadmin sees **View permissions** in the row menu. Toolbar **Export** downloads the active tenant backup from **`rolesExportPermissions`**. Toolbar **Import** asks for a JSON file, confirms, then calls **`rolesImportPermissions`** for the active tenant only. A superadmin row menu also has **Export** and **Import** for that one role. The Roles table columns are Actions, Code, Name, Description, and Status.

**View** — users, units, tenants, and blogs open a read-only infolist page, not a dialog. The page uses the same card header as a form: title and subtitle on the left, breadcrumb **`… / View`** on the right, **`border-b`**, and **Back** on the left of the footer. Fields come from **`components/common/InfoList.vue`**. Each field sits in its own box: a thin grey border, a very light grey fill, and 8px corners. The gap between boxes is the dense grid gutter, 8px. The label is regular weight and smaller than the value, in its stored case. Two fields share a row from the **`sm`** breakpoint. **`InfoList`** accepts **`columns="1"`** to keep one column on every breakpoint. An item may set **`md`** so the tenant view can match the form column widths from the **`md`** breakpoint. A section title is **`text-subtitle-1`** and bold. Later sections have a top border; the first section does not. An empty value is **—**. The footer keeps **Back** on the left. **Update** sits on the right when the record is not trashed and the user has the matching **`update`** permission. A user whose status is inactive does not get **Update**. **Back** sets the list pending key and returns to the list, which restores the stored page, search, and scope. A trashed user, unit, or tenant opens with **`?trashed=1`**. Delete, force delete, and restore stay dialogs on the list. Roles have no view page.

- **`/users/:id`** renders **`components/users/UserInfo.vue`**. **Account** comes first and holds Username, Email, Full name, Phone, Email verified, Status, and Last login. **Roles** sits below Account as a row of primary tonal chips inside the same field box. **Impersonate** is shown when the record is not trashed, the row is not the signed-in user, the JWT has no **`impersonatedByUserId`**, and the user has **`users.impersonate`**. It calls **`usersImpersonate(targetUserId)`**, stores the new tokens, and reloads. A session that is already impersonating is rejected by that mutation. **Update** opens **`/users/:id/edit`**. **Move tenant** opens **`/users/:id/move-tenant`** when the active role is superadmin, the record is not trashed, and the row is not the signed-in user. The list action icon and the view button use **`darkgreen`**. **Reset Password** sits with those actions when the user has **`users.update`**. It calls **`resetUserPasswordById`**. The signed-in user's own row keeps **View** and hides **Update**, **Move tenant**, **Delete**, **Restore**, **Force Delete**, and **Reset Password**. Their own profile stays on **`/account/profile`**.
- **`/units/:id`** renders **`components/units/UnitInfo.vue`**. Rows: Code, Name, Description, Parent (`code — name`), Active, Created. **Update** opens **`/units/:id/edit`**.
- **`/tenants/:id`** renders **`components/tenants/TenantInfo.vue`**. Core rows follow the form: Code and Name share a row from **`md`**, Description spans the full row, then Created. Named sections follow the form order: **Public site identity**, **Public contact**, **Brand assets**, and **Social media**. Site name is half width; Site description spans the full row. **Public contact** places Public phone and Public email at one-third width each, then Public address on the full row. Social handles share rows in pairs, with TikTok left on the last row. **Brand assets** shows the square logo, the horizontal logo, generated favicons, and generated horizontal-logo sizes in bordered cards. Every stored image on that view can be clicked, or opened with Enter or Space, to the same full-screen preview used on Posts and Pages, with **Details** and **Close**. A placeholder does not open the preview. **Update** opens **`/tenants/:id/edit`**.
- **`/blog-posts/:id`** renders **`components/blog-posts/BlogPostInfo.vue`**. The view has tabs **Content**, **Meta**, and **Images**. **Content** is the default tab. Above the article body it shows the generated link preview from `seoImageUrl`. The **Cover** label and the size **1200×630** are not shown above that image. The preview spans the content width, keeps the 1200×630 ratio, and is not cropped. If that image is missing, the same frame shows **No cover yet** and, for users with `blog_posts.update`, a **Generate images** button. The button requires a saved blog image and is disabled while generation is queued or running. Generation errors appear in the Content tab as well. JSON is rendered as headings, lists, quotes, links, and horizontal lines. **Meta** shows the InfoList rows: Title, Slug, Excerpt, Status, Featured, Category, Tags, Author, Publish date, SEO title, SEO description, Created. **Images** shows the blog image and every generated size in bordered cards. The blog image spans the card width in a 16:9 frame. There is no generate-status chip. **Generate images** sits centered outside the blog image card, below the **Generated Images** section header. That section uses **`EntityFormSectionHeader`**. A failed generate shows the error alert below the button. Each card shows the label, the size, and the full image without cropping. There is no **Download** button. A missing blog image shows **No blog image yet. Add the blog image on the edit page.** A size that has not been generated shows **Not generated yet**. A stored image on **Content** or **Images** can be clicked to open a full-screen preview. The preview uses a black scrim at opacity `0.88`. The top-right toolbar has **Details** (`mdi-information-outline`) and **Close** (`mdi-close`), each an elevated icon button with a 2px white border. **Details** toggles a card with **Label**, **Size**, and **Dimensions**. For a generated size, Size comes from `blog_post_images.sizeBytes` and is shown as B, KB, or MB. Dimensions come from `blog_post_images.width` and `blog_post_images.height`. Those fields are loaded as `images { kind width height sizeBytes }` on `blogPostsFindOne`. The master blog image stores only `imageUrl`, so its preview Size shows **—** and its Dimensions show **3840 × 2160**. A missing size shows **—**. The card does not show a file name or type. Close, the backdrop, or Escape closes the preview. A placeholder or a generating skeleton does not open the preview. The blog image picker on the edit form stays unchanged. The pictures come from `imageUrl`, `thumbnailUrl`, `seoImageUrl`, `youtubeUrl`, `squareUrl`, `portraitUrl`, and `storyUrl`. The master URL lives in `blog_posts.imageUrl`. Generated URLs live in `blog_post_images`, one row per blog and kind. **Update** opens **`/blog-posts/:id/edit`**. The blog edit page places **View** after **Save** and before **Cancel**. **View** opens **`/blog-posts/:id`**. A trashed article opens with **`?trashed=1`**. When the record is active, **Set featured** / **Remove featured** is available to users with `blog_posts.update` and saves through `blogPostsSetFeatured`. **Publish** / **Unpublish** is available to users with `blog_posts.publish` only. Publish uses `mdi-eye-outline` with the success color. Unpublish uses `mdi-eye-off-outline` with the error color. Publish sets status to **Published** and publish time to now. Unpublish sets status to **Draft** and clears publish time. The blog edit form still requires `blog_posts.update`; its Status and Publish date controls are disabled without `blog_posts.publish`. Saving other blog fields only needs `blog_posts.update` when status and publish time are unchanged. These actions reload the view and show a success snackbar; errors appear in the view alert.
- User role scope view stays on **`/user-role-scopes`** as a dialog titled **View user role scope**, with the same primary header and **`max-width="560"`** as create and update. It loads **`userRoleScopesFindOne`**. Rows: User — role, Scope type, Scope, Created, shown with **`components/common/InfoList.vue`** in one column (`columns="1"`). The footer is **`v-spacer`**, then **Update** when the caller has **`user_role_scopes.update`**, then **Close**. **Update** closes the view dialog and opens the existing update dialog. The update dialog footer is **Save**, then **View** when the caller has **`user_role_scopes.read`**, then **Close**. **View** closes the update dialog and opens the view dialog for the saved record. Opening **`/user-role-scopes/:id`** redirects to **`/user-role-scopes?view=<id>`**, which opens that dialog and then clears the query.
- category view stays on **`/blog-categories`** as a dialog titled **View category**. Rows: Name, Slug, Parent, Description, Created, in one column. tag view stays on **`/blog-tags`** as a dialog titled **View tag**. Rows: Name, Slug, Created. The update dialog for a category or a tag places **View** between **Save** and **Close**. **View** closes the update dialog and opens the view dialog for that saved record.

**Blog publication permissions** — `blogPostsPublish` and `blogPostsUnpublish` require only `blog_posts.publish`; publish sets status to Published and publish time to now, while unpublish sets status to Draft and clears publish time. `blogPostsSetFeatured` requires only `blog_posts.update` and accepts the desired boolean value. `blogPostsUpdate` requires `blog_posts.update`; it does not require `blog_posts.publish` when content is saved with an unchanged status and publish time. Changing status or publish time still requires `blog_posts.publish`. The blog edit form disables Status and Publish date for users without `blog_posts.publish`.

**Posts list views** — `/blog-posts` displays the existing table; `/blog-posts-grid` replaces the table header and rows with responsive cards inside the same bordered container, toolbar, and pagination footer. Both use the same `BlogPostList` component and GraphQL query; the grid sort selector offers **Published: newest**, **Published: oldest**, and **Recently updated**. Both views offer server-side Status and exact Category filters in the toolbar. Filter placement and style follow **§0e**. Changes apply immediately; do not add an Apply button or draft filter values. Reset clears all filters. Applying a filter or resetting returns to page 1 and clears the selection. The view switch preserves filters, search, pagination, supported sorting, All/Trashed, and selection. When switching from an unsupported table sort, grid defaults to Published: newest and page 1. Returning from a blog view or form restores the originating list view. Grid cards show the thumbnail, falling back to the master image and then a placeholder, plus title, excerpt, category, featured state, status, publication time, selection, and permission-controlled actions. Grid search, pagination, sort, Generate images, and Create Post retain the table behavior. The Posts sidebar item remains active on `/blog-posts-grid`.

## 0d. Active / trashed toggle

Users, Units, Tenants, and Posts use **`v-btn-toggle`** with class **`list-scope-toggle`**. categories and tags use permanent delete and do not have a Trashed view.

- Outer corners are rounded (**8px**).
- Border width and label stay on the template button: **`thin`** stroke, capitalized text, **`letter-spacing: 0`**, font weight **500**. Do not apply the **1px** button chrome from **§0a** to this toggle.
- The seam between **All** and **Trashed** is that same **`thin`** line. Do not stack a second border on that join (`divided` is not used on this toggle).
- **All** has no icon. **Trashed** keeps **`prepend-icon="mdi-delete-outline"`**.
- **All** and **Trashed** are **`v-btn`** controls that reload the list. The selected button shows **`:loading`** while that reload runs.
- The Posts Table/Grid switch uses the same `list-scope-toggle` border, seam, and 8px corners, with a 40px height matching **Create Post**.

## 0e. List filter placement and style

The Users list (`pages/users/index.vue`) is the reference for list-filter placement and style. Posts, Pages, and Comments reuse this pattern. Units, Tenants, Roles, categories, tags, and Contact submissions do not use this filter dropdown.

### Placement

- The **All / Trashed** (or Comments **All / Trash**) scope toggle stays above the table, centered. It does not move into the table toolbar.
- Search and the filter control sit in the table toolbar (`v-toolbar` with class **`list-toolbar`**), not above the table and not as extra status tabs.
- Toolbar order is the filter icon button, then **Search**, then the remaining toolbar actions such as **Generate images** and **Create Record** / **Create Post**. The filter stays before Search on every admin list that has both.
- Search uses class **`list-search-field`** (300px on desktop). From 960px the toolbar content is right-aligned.
- Below 960px the filter button stays immediately before Search on the same row. Search fills the remaining width. The remaining actions stay on the next row, still right-aligned.
- Application logs keep **Level** before Search. Below 960px **Level** and Search each take the full toolbar width, with **Level** first, because **Level** is a labeled select. **Refresh** stays after Search, right-aligned.

### Filter button

- The control is an icon button with global classes **`list-filter-btn`** (and **`list-filter-btn--active`** when open or active) defined in `assets/scss/components/_VMobile.scss`: **`icon`**, **`variant="outlined"`**, **`density="comfortable"`**, icon **`mdi-filter-outline`** at size **20**. It is not a labeled **Filter** button.
- Idle border is `rgba(var(--v-theme-on-surface), 0.22)` and the icon is `rgba(var(--v-theme-on-surface), 0.7)`.
- While the menu is open, or while any filter group is active, the border and icon use the primary color.
- A floating **warning** badge shows how many filter groups are active. On Users that count is Status and/or Roles, at most 2. The badge is hidden when no group is active.
- The menu uses **`close-on-content-click="false"`**, **`location="bottom end"`**, and **`offset="8"`**, so the panel opens 8px below the button and aligns to its end edge.

### Filters panel

- The panel is a **`v-card`** with global class **`list-filter-panel`**, **`rounded="lg"`**, **`elevation="8"`**, and **`min-width="280"`**. It has a 1px border `rgba(var(--v-theme-on-surface), 0.08)`. The outer card has no padding utility.
- The header row uses **`px-4 pt-4 pb-2`**: title **Filters** (`text-subtitle-1 font-weight-bold`) on the left, **Reset** (`list-filter-reset`) on the right. There is no primary title bar and no **Apply** footer.
- **Reset** is a native text button: no border, transparent background, error color, `0.875rem`, weight **600**, padding **0**. Hover underlines the label. **Reset** clears every filter group, returns to page 1, and reloads the list.
- Field content uses **`px-4 pb-4`**. Each field label sits above its select (`text-body-2 font-weight-medium mb-1`). This label-above-select layout is only for the filter panel; create and update forms keep the outlined floating label.
- Each select is outlined, compact, **`rounded="lg"`**, **`hide-details`**, **`clearable`**, and uses placeholder **All**. A change applies immediately, returns to page 1, and reloads the list. Do not keep draft filter values behind an Apply button.
- Users fields are **Status** and **Roles**, both multi-select. Other lists keep the same placement and panel style; only the field set changes.

## 0g. Dashboard

`/dashboards/dashboard` opens with the context cards in `components/dashboards/DashboardContextCards.vue`. Template metric widgets are not shown.

- The cards sit on the page background: outlined, 16px radius, no elevation.
- First row: application name from `APP_NAME` with its version, then the signed-in name, active role, email, and **Sign out**.
- Second row: **Date**, **Day**, and **Time (WIB)**. Values use the Jakarta timezone. **Sign out** uses the existing client logout.
- In development, the Auth Snapshot stays below those cards.

## 0h. No-role access page

A signed-in account with no active role does not open the dashboard or other authenticated pages.

- Password login and Google login open the earliest membership that already has a role. If the first membership already has a role, that tenant is opened. If no membership has a role, an empty `activeRoleCode` goes to **`/auth/no-role`**.
- After password login, Google login, or Google profile completion, an empty `activeRoleCode` goes to **`/auth/no-role`**.
- `middleware/auth.ts` sends later visits to authenticated pages to the same path when `usersMe.activeRoleCode` is empty or that role is no longer in `usersMe.roles`.
- The page uses the blank login layout. Copy is English: title **Access not available**, subtitle **Your account does not have a role in the system.**, detail **Please contact us to get access.**, button **Back to Login**. The page does not show an error code.
- **Back to Login** signs the session out and returns to **`/auth/login`**. That button shows **`:loading`** while logout runs.
- Google onboarding still goes to **`/auth/complete-google-profile`** first.

## 0m. Not found page

An unknown route renders **`error.vue`**. The page mounts **`v-app`**. A cold open of that route does not flush the Vuetify theme stylesheet through the document head, so **`plugins/vuetify.ts`** writes **`#vuetify-theme-stylesheet`** into the document and keeps it in sync with the active theme. Without that stylesheet the primary fill is transparent and the white label disappears on the white page.

- The page is text only. A large primary **404** sits above the English copy **Opps!!!** and **This page you are looking for could not be found.** The illustration is not used. The block is centered, with side padding, so the copy wraps inside the viewport on a narrow screen.
- The action is **Go Back to Home**: **`color="primary"`**, **`variant="flat"`**, **`rounded="pill"`**, **`class="px-4"`**. The label is white on the primary fill.
- The button calls **`clearError({ redirect: "/" })`**.
- **`/auth/404`** uses the same panel and goes to **`/`**.

## 0i. Application logs

A signed-in superadmin can open **`/system/logs`**. Other roles are sent to the dashboard.

- The sidebar item **Logs** sits in **System**, after **Job queues**, and is shown only when the permission set is `*`.
- The page lists application log files `app-YYYY-MM-DD.log` and `error-YYYY-MM-DD.log`. The newest app file is selected first.
- Entries are paginated, newest first. Page sizes are 10, 25, 50, 100, and 250. The File select sits above the table. Under that select, outlined summary cards show File, Type, Size, and Updated, in the same pattern as the Job queues summary cards. Type is **Application** for `app-YYYY-MM-DD.log` and **Error** for `error-YYYY-MM-DD.log`. Level, Search, and Refresh sit in the table toolbar, with **Level** before Search. Below 960px **Level** and Search each take the full toolbar width, with **Level** first. Search and level filter apply on the server.
- Copy is English: title **Application logs**, subtitle **Operational log files from the application.** Opening `/system/logs` without a superadmin session role goes to the dashboard.

## 0j. Messages

Internal mail lives at **`/messages`**. The sidebar item **Messages** sits under **Home**, after **Dashboard**, and has no `requiredPermission`. Any signed-in session with a role can open it. **Notifications** sits under **Home**, after **Messages**.

- The page is one elevation 10 card. The header is title **Messages** and subtitle **Internal mail with people in the active tenant.**
- Folders are **Mail** and **Draft**. **Mail** lists received and sent conversations together. On desktop Search and **Compose** sit together on the right, and Search stays max-width 300px. Below 960px Search is full width, and **Compose** stays on the right of the next row. **Compose** keeps its label while that row still has room. **Mail** and **Draft** sit at the top of the thread list container, aligned to the left. **Compose** uses the same chrome as **Create Record**: success tonal, compact, height 40, and `mdi-plus`. **Compose**, **Mail**, and **Draft** show **`:loading`** while their request runs. The list loads 25 threads at a time and appends the next 25 when the list is scrolled to the bottom. There is no Rows, Previous, or Next control on this page. Changing folder or search starts again from the first 25.
- The list is a two-pane shell. The left list and the conversation panel share the same height. Each row is one conversation for one counterpart and one subject. The same person can appear more than once when the subjects differ. Each row shows the counterpart avatar or initials, name, subject, and time. The last letter body is not shown on the row. The tenant name is not shown on the row. An unread row keeps the counterpart name in bold, and the unread count badge is not shown. The time sits on its own line under the subject, aligned to the left, and uses a smaller size than the subject. The same smaller time size is used under the sender name in the conversation panel. The subject uses the full row width beside the avatar. The subject sits 2px below the counterpart name; the time sits 2px below the subject. Hover and the clicked row use the same info color wash and 0.4s width animation as the Units sidebar item. The click uses that wash. The list container keeps an 8px radius. The rows have square edges. Each row uses 8px padding on the top and bottom. There is no online indicator. **Mail** opens the conversation on the same page. **Draft** opens the compose dialog.
- The conversation panel is an outlined inner card. Before a conversation is opened, the panel shows a centered empty state: a circular mail icon, **Select a message to read it**, and a short hint to choose a conversation from the list. After a conversation is opened, the header uses the same style, padding, and margin as the main card header: `pa-6 border-b`, title `text-h4 font-weight-bold mb-1`, and subtitle `text-subtitle-1 text-medium-emphasis mb-0`. The title is the thread subject. The subtitle is the tenant name of that conversation. Sent letters appear oldest first. Each letter shows sender, time, and body. The time under the sender name uses the same smaller size as the time on the list row. A received letter that is still unread stays closed. The closed letter is a centered panel: **New message**, the hint **Open this letter to read the message.**, and a success tonal pill **Open** with `mdi-email-open-outline`. **Open** reveals the body and attachments and marks that letter read. Opening the thread, including from a poll while the thread stays open, leaves unread letters closed. Attachments sit at the end of that letter body as a row with a file icon, filename, and size. Clicking an attachment opens a preview dialog with a primary header that shows the file name. A PDF opens in a frame, and a JPEG or PNG opens as an image. The footer has **Open in new tab** and **Close**. JPEG and PNG are attachments, not a media gallery. The reply panel overlaps the bottom of the letter list. A 56px fade above that panel blurs the letter text and grades into the panel surface, class `messages-reply-panel`. The letter list has 75px bottom padding, and the reply panel uses a smaller top padding, so the last letter stays above that fade. Reply is shown only when `canReply` is true. The reply form uses `validate-on="input lazy"`. Empty **Reply** shows **Reply is required** on the field. The reply form has **Reply**, a paperclip icon, and **Send**. The paperclip sits immediately left of **Send**. **Send** uses the same success tonal pill as Compose **Send**, and `BrandTelegramIcon` from `vue-tabler-icons` (`tabler:brand-telegram`), size 18, stroke-width 1.5. There is no subject field and no attachment text field. Chosen files appear as closable chips above that row. Otherwise the reply area shows a centered read-only panel with the title **Reply unavailable** and the hint **You can still read this conversation, but can't send any reply.** That panel uses the same centered layout, 12px radius, and primary wash as a closed letter.
- **Compose message** and **Edit draft** are dialogs on this page, max-width 640, primary header, `validate-on="input lazy"`. **To** is a searchable autocomplete. The selected recipient stays in that list, and opening the list after a selection still shows recipients. **Subject** is required on a new letter. Attachments accept PDF, JPEG, and PNG through a paperclip icon immediately left of **Send**. Chosen files appear as closable chips. Footer: **Delete draft** when editing a draft, then the paperclip, **Send**, **Save draft**, and **Close**. **Send** is the form submit for **`message-compose-form`**. **Save draft** stays a separate button. **Delete draft**, **Send**, and **Save draft** show **`:loading`** while their request runs. **Send** uses `BrandTelegramIcon` from `vue-tabler-icons` (`tabler:brand-telegram`), size 18, stroke-width 1.5. Reply longer than 10000 characters is rejected on the **Reply** field.
- Success uses the standard top-right pill snackbar. Failed load, open, save, send, and delete use the standard top-right error snackbar, with the server message as the description. The page and the compose dialog do not use `v-alert`. Compose field validation stays on the **To**, **Subject**, and **Message** fields. Empty **To** shows **Recipient is required**. Empty **Subject** shows **Subject is required**, and empty **Message** shows **Message is required**. Those errors appear when the field loses focus, and again on **Send** or **Save draft**. Both actions use the same validation. Reply field validation stays on the **Reply** field.
- Messages registers with the shared poller every 15 seconds. A poll refreshes the first 25 threads and merges them into the loaded list without resetting scroll. The poll does not show the list progress bar or **Loading conversation...**. Opening `/messages?thread=` opens that conversation and leaves unread letters closed.
- Spike routes `/apps/chats` and `/apps/email` stay leftover mocks. They are not this mail.

## 0k. Notifications

Notification history lives at **`/notifications`**. The sidebar item **Notifications** sits under **Home**, after **Messages**, and has no `requiredPermission`. Any signed-in session with a role can open it.

The Messages and notification history lists share compact text sizes: title `0.875rem`, subject or body `0.75rem`, and time `0.6875rem`.

- The page is one elevation 10 card. The header is title **Notifications** and subtitle **History of notifications you have received.**
- The list is item rows, not a table. Each compact row shows the mail icon, title and body on the left, with the time and unread dot on the right. The list container keeps an 8px radius. The rows have square edges and 10px vertical padding. The body sits 2px below the title; the time uses a smaller size than the body. Hover and click use the same info color wash and 0.4s width animation as the Messages list. An unread row keeps the title in bold and shows a dot.
- Filters are **All** and **Unread**. **All** is selected first. Changing the filter starts again from the first 10 rows. The selected filter button shows **`:loading`** while that reload runs.
- The first load asks for 10 rows. **Load more** appends the next 10. There is no Rows, Previous, or Next control. **Load more** is hidden when there is no next page.
- The list comes from `notificationsFindAllPaginated`. **Unread** sends `unreadOnly: true`. The query uses `limit` 1–250 and default 10, newest first.
- **Mark all as read** appears only when unread notifications exist. It calls `notificationsMarkAllAsRead` and reloads the current filter.
- Clicking a row follows the bell. A row with `actionPath` opens that path. A message notification opens `/messages?thread=…`, leaves the letter closed, and leaves the notification unread until **Open** is used on that letter. A row without `actionPath` calls `notificationsMarkAsRead`.
- Opening this page does not mark notifications read.
- An empty **All** list shows **No notifications yet.** An empty **Unread** list shows **No new notifications.**
- A failed load stays in a `v-alert`. The history shows only the active tenant. Contact and comment notifications also require the active role’s matching read permission, unless the session is superadmin.

## Loading

**Media Library** (`/media`) lists visible object-storage files and folders by bucket with breadcrumb navigation, folder search and file preview. Cards use MDI file icons based on the displayed filename extension for PDF, image, video, audio, Word, Excel and PowerPoint, with a generic file icon for other types. Cards do not load image thumbnails; the file URL is requested when opening the preview. Empty folders show a centered folder icon and a hint suited to the available actions; searches with no matches show a search icon and a different hint. Clicking a file or folder card opens it; Enter and Space provide the same action. A separate delete icon is shown only for managed items when the user has permission; it opens a confirmation dialog without opening the card. The delete confirmation uses **`DeleteRecordSummary`** to show only the file or folder name. Folder cards show **Folder** and the number of visible files directly inside that folder. When a folder has no files directly inside it, the card shows **Folder** without a file count; nested files are not counted. Message attachment folders use thread IDs and show each attachment's original filename. The preview follows Messages attachments: a primary header with the filename, a scrollable image or PDF preview, and **Open in new tab** / **Close** in the footer. Other files show a fallback message. The folder path is a vertical, indented hierarchy; each level remains clickable and keeps the original name and case. **My media** opens `media/{activeTenantId}/{userId}/` for the current session. Files in other user folders and older tenant folders remain accessible according to tenant permissions. Upload, new folder, and delete follow the matching `media.*` permission; uploads are inside the current user's folder. Referenced and unmapped objects remain protected; managed folders must be empty before deleting. Server errors close the action dialog and show the server message in the standard error snackbar. Private message attachments remain visible only to participants, except for the superadmin session.


Page navigation and a browser refresh show the book Lottie overlay until the destination page appears. The overlay does not wait for page data. The Lottie sits on a full-width surface panel behind the animation. Form and view pages keep **`v-skeleton-loader`**. Tables keep the table loading indicator. Those local indicators stay in place.

In-page data requests that are not covered by a loading button show a spinning indicator in the top-right corner. GraphQL queries and mutations, multipart uploads, and token refresh use that spinner unless a **`v-btn`** is already showing loading, or the page overlay is still visible. When any **`v-btn`** has class **`v-btn--loading`**, the top-right spinner stays hidden. After that button loading ends, the spinner still stays hidden for the request the button already covered.

Every **`v-btn`** that starts an AJAX request shows **`:loading`** on that button. This includes **All** / **Trashed**, **Mail** / **Draft**, **All** / **Unread**, **Compose**, **Delete draft**, **Remove photo**, **Reload**, **Logout**, **Sign In**, **Continue with Google**, **Back to Login**, and **Exit** on Google onboarding. A **`v-list-item`** action stays a list item and does not use button loading. Compact CRUD action menus stay **`v-list-item`**.

**Select Role** choices are **`v-list-item`** rows. They do not use button loading. A role switch uses the top-right spinner.

Polling stays silent. A poll does not show the page overlay, the top-right spinner, the Messages list progress bar, or **Loading conversation...**.

## Polling

BlackPearl uses one shared poller in **`composables/useAppPolling.ts`**. A feature registers a task with an id, an interval, and a callback. The poller keeps one timer for all registered tasks and pauses while the tab is hidden. A poll task does not show the page overlay or the top-right spinner. Current tasks are **Messages** every 15 seconds and the notification count every 30 seconds. A later feature that needs polling registers another task on this same poller.

## 0f. Header, profile, notifications

On hover and while its menu is open, the notification bell keeps the Solar line duotone icon and matches the settings button's primary color and circular light primary background.

- The browser title uses `APP_NAME` from `runtimeConfig.public.appName`. The default layout falls back to **BlackPearl** when that value is empty. When a page does not set its own title, the tab shows `APP_NAME`. A distinct page title is shown as `{page} - {APP_NAME}`.
- The vertical header does not show the template search field.
- Desktop chips: **Development** (development only), the active role, the active tenant, and **Impersonating** when the JWT has **`impersonatedByUserId`**. The role chip is outlined, uppercase, shows **`mdi-shield-account-outline`**, and shows the role name from **`activeRoleCode`**. When the account has one role and no **`activeRoleCode`** yet, that role name is shown. The tenant chip is outlined, color **info**, and shows the active tenant name from **`authActiveTenant`** in its stored case. It stays hidden when that name is empty. The tenant chip is clickable and shows **`mdi-open-in-new`** in a filled circle, set toward the right edge of the chip with space after the tenant name. Clicking it opens **Switch tenant**. The role, tenant, and Impersonating chips are repeated in the mobile overflow menu as full labeled badges, with the same labels, chip style, and tenant append mark as the desktop header. Those badges stay full badges below 960px. They stack at the top of the overflow panel, aligned to the right. The bell and the profile avatar sit together on the right of the row below. The bell uses **`variant="text"`**, the same borderless header icon as the desktop bell. The overflow copy sits outside the toolbar, so that variant stays explicit. Without it the button falls back to elevated and picks up the elevated button edge.
- Below the **md** breakpoint (viewport under 960px), the desktop chip row, the bell, and the profile avatar stay hidden. The header then shows the menu button, the full app name, settings, and the overflow dots. Role, tenant, Impersonating, the bell, and the profile avatar stay in that overflow menu. Settings stays in the header and is not repeated in the overflow menu. **Development** stays desktop-only and is not repeated in the overflow menu. The overflow panel, the profile menu, and the notification menu align with the header bar and share its width and side edges. The overflow panel opens 8px below the header bar. The profile menu and the notification menu open below the overflow panel, with an 8px gap, and do not cover that icon row. Spike CSS in `assets/scss/layout/_sidebar.scss` still sets `.v-menu.mobile_popup .v-overlay__content` to width 100% and max-width 92%, or 96% from 767px. `plugins/mobile-header-popups.client.ts` places the visible overflow, profile, and notification overlays on the header edges and reapplies `left`, `right`, `width`, `max-width`, and `top` with `!important` if Vuetify rewrites the overlay style. The plugin marks those overlays with `data-mobile-header-popup` and clears the aligned styles above 960px. Do not rely on the Spike max-width alone for this alignment. The mobile logo wrapper does not use **`w-40`**. In `assets/scss/layout/_topbar.scss`, **`w-40`** is `width: 40px` with `overflow: hidden`, which crops the text logo to a few letters.
- Do not put a Vuetify display utility such as **`d-flex`** or **`d-inline-flex`** on the same element as **`hidden-*-and-down`** or **`hidden-*-and-up`**. Those display utilities set `display` with `!important` and override the hide class, so the desktop chips stay visible and push settings, the bell, the avatar, and the overflow menu off a narrow header. Put the hide class on a wrapper and the flex class on an inner element.
- The profile activator is the avatar. The menu shows name, role, the active unit when the role has one, email, and the active tenant name. The menu does not show the tenant address. The close control is a circular primary tonal button with **`mdi-close`**. The tonal chrome in **§0a** is the only border on that button. Do not add a second circled close icon. **Switch Role** calls **`authSetActiveRole`** with the role and, when present, its unit. **Logout** and **Exit Impersonate** show **`:loading`** on that button. **Exit Impersonate** calls **`usersExitImpersonate`**. There is no impersonation banner in the layout.
- **Switch tenant** is a scrollable dialog with **`max-width="920"`**. The title uses **`text-h6 pa-5 border-b bg-primary text-white`** and a white **`mdi-close`** button. There is no footer. The body is **`v-card-text`** with **`pa-5`**. Search is a row with an outlined compact field labeled **Search code or name** first, then a primary tonal **Search** button. Errors use a tonal **`v-alert`**. The table uses **`border rounded-md`**, **`hover`**, **`density="compact"`**, and **10** rows per page. The first column is **Actions**. A selectable row shows a **`darkgreen`** tonal button with **`mdi-swap-horizontal`** and the label **Switch**. That button uses the same **`darkgreen`** color as **Move tenant**. The other columns are **Code** and **Name**. Search filters code and name. Clicking a selectable row or its **Switch** button enters that tenant. The list comes from `authMyTenants`. For a non-superadmin that list contains only memberships that already have a role. A tenant with no role cannot be selected. Superadmin still sees every tenant that is not deleted. The active tenant stays in the list, is shown first, and is marked **Current**. That row cannot be selected and has no **Switch** button. Entering a tenant calls `authSetActiveTenant`, stores the new tokens, and reloads the page. An empty list shows **No tenant is available.** A search with no match shows **No matching tenant.** Settings keeps Theme and Software information. The tenant switcher is not in that drawer.
- Each vertical sidebar item keeps its own hover color. Hover and the active item paint a 12% wash of that theme color and animate the wash width over 0.4s. **Tenants** uses **`purple`**. Light theme purple is `#9c6ade`. Dark themes use `#b794f4`. The wash and icon color come from `--v-theme-purple` in `assets/scss/layout/_sidebar.scss`.
- Vertical sidebar items stay compact to save vertical space. Each item is 32px tall, with a 20px icon in a 28px icon box. Section labels use a 26px minimum height and a 10px top margin after the first section.
- The **Blog** sidebar section sits after Access and before Tenancy. It lists Posts, Pages, Categories, Tags, Comments, and Contact submissions. The separate **Media** section lists Media library. Each item shows when the session has the matching read permission. Blog data and operations use the active tenant.
- Sidebar access follows the active role. A role with a unit scope lists one option per unit. After login, **Select Role** opens on the dashboard when more than one option exists and the session is not impersonating. Closing it keeps the first combination. The dialog says choosing a role replaces the permissions for this session with that role. Each choice is a **`v-list-item`**. The active choice shows a check icon. Choosing another role uses the top-right spinner.
- The notification menu is titled **Notifications** and is about 380px wide. It loads `notificationsCountUnread` and, when opened, `notificationsFindAllPaginated` with `unreadOnly: true`, page 1, and limit 20. Each menu row matches the Messages list: 8px vertical padding, 14px title, 12px body, and 2px gaps before body and time. Title and body are truncated to one line. The time is aligned left. The time uses the same size as the Messages list time: `0.6875rem`, line-height `1.2`, and letter-spacing `0.02em`. The bell registers with the shared poller every 30 seconds. The list and unread count show only the active tenant. Contact and comment notifications also require the active role’s matching read permission, unless the session is superadmin. A badge shows the unread count, capped at **99+**. **Mark all as read** appears only when unread items exist. An empty list shows **No new notifications.** Clicking a row opens `actionPath`. A message notification opens `/messages?thread=…`. That click opens the thread and leaves the letter closed. The letter and the matching notification stay unread until **Open** is used on that letter. A contact or comment notification opens its admin view. That view marks the source notification read for the current user and refreshes the bell. The menu footer always shows **See all notifications**, including when the unread list is empty. That button opens `/notifications`.

## 0l. Mobile layout

The shared mobile breakpoint is the viewport under **960px**. Shared rules live in `assets/scss/components/_VMobile.scss`, with table rules in `_VTable.scss` and dialog rules in `_VDialog.scss`. Header popup placement lives in `plugins/mobile-header-popups.client.ts`. Toolbar label collapsing lives in `plugins/mobile-button-labels.client.ts`.

- Page cards keep the existing left and right page margin. Cards and grids use `min-width: 0` so content does not push past that margin. Dashboard cards use `minmax(0, 1fr)`. Below 600px the dashboard user card stacks **Sign out** under the identity block.
- On desktop the profile menu sheet is `min(385px, calc(100vw - 24px))`, so it stays inside the viewport. Below 960px the overflow panel, the profile menu, and the notification menu use the same width and side edges as the header bar. The overflow panel sits 8px below the header. The profile menu and the notification menu open 8px below the overflow panel and do not cover that icon row. Overflow chips stay full labeled badges, stacked on the right of the overflow panel. The bell sits on the right with the profile avatar and stays borderless. Settings stays in the header and is not repeated in the overflow menu. The profile close control keeps a single border. Placement follows **§0f**.
- List tables stay tables. The table wrapper scrolls horizontally. Columns keep their content width. The first column stays sticky. Below 960px a fade on the table edge shows that more columns are available.
- On a CRUD list without a filter control, **Search** stays before the other toolbar buttons. On a list that has both a filter and Search, the filter sits before Search, then the remaining actions. Filter placement and style follow **§0e**. Application logs put **Level** before Search, then **Refresh**. On desktop the Search and button group is aligned to the right, and Search stays max-width 300px. Below 960px a list without a filter keeps Search full width of the table panel, and the other toolbar buttons sit on the next row. Below 960px a list with a filter keeps that filter immediately before Search on the same row, Search fills the remaining width, and the remaining actions stay on the next row, still right-aligned. Below 960px Application logs keep **Level** before Search, and both take the full toolbar width. The toolbar keeps 16px side padding and 12px vertical padding so the controls do not sit on the table border. **Switch tenant** keeps Search before its other controls. On Messages, Search and **Compose** stay on the right on desktop. Below 960px Search is full width, and **Compose** stays on the right of the next row. **Mail** and **Draft** sit at the top of the thread list container, aligned to the left. The Job queues **Queue** select and the Application logs **File** select are also full width of the card content. The All/Trashed toggle stays above the table.
- Below 960px toolbar buttons stay on the right while any button in that group still shows a label. A labeled button that already has an icon keeps its label when the row still has room, especially when that group has only one or two such buttons. **Compose**, **Create Record**, **Export**, **Import**, **Refresh**, **Clear history**, **Switch**, **Sign out**, **Impersonate**, and **Move tenant** follow this. The button becomes icon-only only when the labeled buttons would overflow the row. An icon-only button keeps the label as `aria-label` and stays at least 40px. When every button in that group is icon-only, the group moves to the left. Short labels such as **Save**, **Close**, **Back**, **Send**, **Update**, **View**, **All**, **Current**, and role chips in InfoList keep their text. **Reset Password** and **Save for all tenants** have no icon, so they keep the label and the footer wraps.
- Below 960px a dialog is full width with no outer margin. Inner padding stays. A short dialog keeps its content height. A scrollable dialog can fill the viewport height.
- Below 960px the table footer wraps. First and last page buttons are hidden. Previous and next stay.
- **Assign permissions** tabs stay horizontally scrollable and show arrows so the active tab can stay in view.
- Form and view footers wrap, so actions stay inside the card.

## 1. Form dialogs (`v-dialog` + `v-card`)

**Detailed validation, hints, submit wiring, and in-form errors:** see **[`FORM-UI-UX.md`](./FORM-UI-UX.md)**. Users, units, tenants, and role permissions are pages (§0c). Follow that doc for the page forms and for dialogs that still edit a record (user role scopes). It requires **`validate-on="input lazy"`** on **`v-form`** (not **`validate-on="input eager"`** on each field) so the form does not show validation errors before the user interacts.

**Disabled fields** (`assets/scss/components/_VInput.scss`): the border, floating label, and hint stay the same weight as an editable field. The value stays faint (`--v-disabled-opacity`) so it is clear the field cannot be updated. Username and email on user update, and on **Personal details** at **`/account/profile`**, use this. Those profile fields are **`disabled`**, the same as username and email on **`/users/:id/edit`**.

- Standard structure:
  - `v-dialog` → `v-card`
  - Title: `v-card-title` with a bottom separator, e.g. `class="text-h6 pa-5 border-bottom"` or `border-b` + padding aligned with content.
  - Form body: `v-card-text` with `class="pa-5"` (fields `variant="outlined"`, **`density="compact"`** on CRUD pages — reference `pages/users/index.vue`).
- **Long content:** set `scrollable` on `v-dialog` so **action footer stays pinned** and only the form area scrolls (same as the force-delete dialogs).

---

## 2. Action footer (`v-card-actions`)

- Place **after** `v-card-text`, as its own bar.
- Wrapper class: **`class="pa-5 border-t"`** (padding + top border, consistent with Users).
- Layout: **`v-spacer`** then primary action, then dismiss (for simple Save/Close dialogs).
- **Button order** (right side, after spacer): **Save** → **Close** (primary first, dismiss second — Create User pattern). An update dialog that has a view uses **Save** → **View** → **Close**.

### Button theme (required for Save / Close in form dialogs)

| Button    | Props                                                                    |
|-----------|--------------------------------------------------------------------------|
| **Save**  | `color="success"` `variant="tonal"` `class="px-4 rounded-pill"`          |
| **Close** | `color="secondary"` `variant="tonal"` `class="px-4 rounded-pill"`          |
| **View**  | `color="info"` `variant="tonal"` `class="px-4 rounded-pill"` `prepend-icon="mdi-eye"` |

- Use **`:loading`** on Save during async submit (e.g. `actionLoading` / `assignSaving`).
- **Create/update forms** wired with `v-form` + `type="submit"` (see [`FORM-UI-UX.md`](./FORM-UI-UX.md)): do **not** disable Save only because required fields are empty — **Vuetify rules + `validate()`** handle that. You may still use **`:disabled="actionLoading"`** on **Close** to avoid dismissing mid-submit.

Other secondary actions (e.g. Reset Password) follow the same page pattern (Users: `warning` + `tonal` + `rounded-pill`).

---

## 3. Success snackbar

State:

- `successSnackbar` (`ref(false)`)
- `successMessage` (`ref("")`) — dynamic text; do **not** hardcode long text in the template.

Before showing:

```ts
successMessage.value = "Clear, short success message.";
successSnackbar.value = true;
```

Standard markup (same as Users):

```vue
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
```

**Placement:** inside the main page **`v-card-text`** (sibling after the table/main content), **not** outside `v-card`, matching `users/index.vue`.

---

## 3b. Error snackbar (title + description)

For **failed save / mutation / async actions** (not the main table load error), use a separate snackbar from success. Reference: `pages/units/index.vue`, `pages/tenants/index.vue`.

### State and helper

- `errorSnackbar` (`ref(false)`)
- `errorSnackTitle` (`ref("")`) — short, contextual **English** FE title (e.g. *Failed to create unit*).
- `errorSnackDescription` (`ref("")`) — detail from `error?.message` (GraphQL / network); may be empty. **Do not** translate BE text; pass it through as the description.

```ts
const showErrorSnack = (title: string, description?: string | null) => {
  errorSnackTitle.value = (title || "Something went wrong").trim();
  errorSnackDescription.value = String(description ?? "").trim();
  errorSnackbar.value = true;
};

// Example in catch:
showErrorSnack("Failed to create unit", error?.message);
```

### Differences vs success snackbar

| Aspect | Success (§3) | Error (§3b) |
|--------|----------------|-------------|
| **`rounded`** | `rounded="pill"` | **`rounded="lg"`** — not pill |
| **Content** | Single row: icon + text | **Title** + **description** (optional) |
| **`timeout`** | `2500` | `4000` (two-line text needs slightly longer) |
| **`color`** | `success` | `error` |

### Standard markup

```vue
<v-snackbar
  v-model="errorSnackbar"
  location="top right"
  color="error"
  rounded="lg"
  timeout="4000"
  max-width="420"
>
  <div class="d-flex align-start ga-3">
    <v-icon size="20">mdi-alert-circle-outline</v-icon>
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
```

**Description style:** `text-body-2` + `text-medium-emphasis` so hierarchy is clear vs title.

**Shared CSS** (global in `assets/scss/components/_VMobile.scss`, do not duplicate in page `<style scoped>`):

- `.snackbar-error-text` (`max-width: 340px; word-break: break-word;`) for snackbar error text wrapping.
- `.social-prefix-icon` for social/website `#prepend-inner` field icons across profile, tenant, and user forms.
- When a UI style rule appears in 2 or more pages/components, extract it into shared SCSS (`assets/scss/components/_VMobile.scss`) or a shared component under `components/common/`.

### Table / list load errors

- Keep **`v-alert`** above content for **failed main list load** (pagination) so list problems stay visible without competing with action snackbars.
- Error snackbar §3b is for **user actions** (create/update/delete/restore, failed detail fetch, etc.).

**Placement:** same as success — sibling inside main page `v-card-text`.

---

## 4. Table status (text, not chip)

For status columns (e.g. “Active” / status name):

- Use **`span`** with `class="font-weight-medium"`.
- Highlight active: `:class="{ 'text-success': ... }"` (Users: `statusName?.toLowerCase() === 'active'`; booleans: `Boolean(item.isActive)`).
- Avoid **`v-chip`** for status so it matches Users.

---

## 5. CRUD table toolbar (shadow)

**Row density and typography defaults** (compact tables app-wide): see **§5a**.

- Table class: **`border rounded-md crud-tbl`**.
- Toolbar in `#top` slot: **`flat` `elevation="0"`** + bottom border if needed.
- Toolbar shadow is removed globally via **`assets/scss/components/_VTable.scss`** (`.crud-tbl .v-toolbar`); do not duplicate per-page unless there is an exception.

---

## 5a. Data tables — compact density and typography (global)

**Goal:** More rows fit in the viewport without changing column logic; headers and cells read slightly smaller than the legacy template defaults.

### Vuetify defaults (`plugins/vuetify.ts`)

These components default to **`density: "compact"`** (inherits Vuetify `VTable` CSS variables — header row **40px**, body row **36px** in the bundled `VTable.css`):

| Component | Purpose |
|-----------|---------|
| **`VDataTable`** | Client-side / static lists |
| **`VDataTableServer`** | Server-paginated lists (e.g. Users, Units) |
| **`VDataTableVirtual`** | Virtualized tables |
| **`VTable`** | Simple HTML tables |

New tables pick up compact density automatically. **Override per table** when a screen must stay airy, e.g. **`density="comfortable"`** or **`density="default"`** on that instance only.

Rows-per-page choices are **10, 25, 50, 100, and 250**. There is no **All** option. The backend rejects a page size above **250**.

### App-level SCSS (`assets/scss/components/_VTable.scss`)

Rules under **`.v-data-table`** tighten presentation on top of Vuetify’s compact density:

| Target | Style |
|--------|--------|
| **`th.v-data-table__th`** | **`font-size: 13px`**, medium-emphasis text color |
| **`td.v-data-table__td`** | **`font-size: 13px`**, **`text-wrap: nowrap`** (avoid ragged multi-line cells unless a column opts out in a slot) |
| **`.v-data-table-footer`** | **`padding: 8px 8px`**, **`min-height: 48px`** (pagination / rows-per-page bar) |
| **`.tdhead`** | **`font-size: 13px`** (if used) |

**Mobile:** below 960px the table wrapper scrolls horizontally, the first column stays sticky, and **`.v-data-table-footer`** wraps and centers. First and last page buttons are hidden.

**Other table systems:** `.vue3-easy-data-table` and specialty classes (`.border-table`, `.ticket-table`, `.invoice-table`) keep their own rules; this §5a targets **Vuetify `v-data-table*`** used on CRUD pages.

### Reference pages

- **`pages/users/index.vue`** — `v-data-table-server` + `crud-tbl`
- **`pages/units/index.vue`**, **`pages/user-role-scopes/index.vue`** — same pattern
- **`pages/roles/index.vue`** — plain **`v-data-table`** (no footer), still gets compact rows from defaults

---

## 5a-1. Row action menu — compact pattern (CRUD tables)

Use a compact dropdown pattern for the kebab menu (`mdi-dots-vertical`) in action columns so row actions stay dense and consistent across pages.

The **Actions** column is the first column on Users, Units, Tenants, User role scopes, Roles, Posts, categories, and tags. On lists that can open a record view, the second column opens that view when the user has the matching **`read`** permission: Name on Users, categories, and tags, Title on Posts, Code on Units and Tenants, and User — Role on User role scopes. The cell uses class **`list-record-link`**, which fills the cell so the pointer cursor covers the whole second column. The link stays in the cell flow, so the column width follows the text and does not overlap the next column. The text keeps its normal color and has no underline. On the Posts list, that Title cell shows the title only and does not show a thumbnail. Roles have no view page, and the Roles list does not show an ID column.

### Required markup

- `v-list`: **`density="compact"`** + **`min-width="168"`** + class **`action-menu-compact`**.
- Every `v-list-item` action row: **`density="compact"`** + **`min-height="30"`**.
- Action icons in prepend slot: **`size="16"`**.
- Keep permission guards (`v-if`) and action handlers unchanged; this section only standardizes visual density.
- On the Users action menu, **Move tenant** uses icon color **`darkgreen`**. The same color is used on the **Move tenant** button on **`/users/:id`**.
- The **Switch** button in **Switch tenant** uses **`darkgreen`**, the same color as **Move tenant**.

### Shared style

The typography rule lives globally in `assets/scss/components/_VTable.scss` so it also applies to teleported menus. Do not duplicate it in individual pages.

```css
.action-menu-compact .v-list-item-title {
  font-size: 0.8125rem;
  line-height: 1.2;
}
```

### Applied pages

- `pages/users/index.vue`
- `pages/units/index.vue`
- `pages/tenants/index.vue`
- `pages/user-role-scopes/index.vue`
- `pages/roles/index.vue`
- `pages/blog-posts/index.vue` (Nuxt derives the route `/blog-posts` from the directory name)
- `pages/blog-categories/index.vue`
- `pages/blog-tags/index.vue`

---

## 5b. Table list: paginated vs plain (match backend)

Follow the GraphQL API **shape**:

| API | UI table |
|-----|----------|
| **Paginated** (e.g. `*FindAllPaginated` with `page`, `limit`, `search`, `sortBy`, …) | `v-data-table-server` or equivalent: **search** (toolbar), **pagination**, **server-side sort**, wired to query variables. |
| **Full list** (e.g. `rolesFindAll` without pagination) | **Plain `v-data-table`**: no `#top` search, **`hide-default-footer`**, **`disable-sort`**, column headers **`sortable: false`**. |

Plain example: `pages/roles/index.vue`. Plain **without** toolbar search/pagination/sort (one-shot list): `pages/tenants/index.vue` (`tenantsFindAll` — pass `isDeleted: true` for trash). Paginated example: `pages/users/index.vue` — trash list sends `paginationInput.isDeleted: true` on `usersFindAllPaginated` (default `false` = active only). Same pattern: **`unitsFindAllPaginated`** uses `paginationInput.isDeleted` for trashed units.

---

## 6. Checklist before merging new UI

- [ ] Form dialogs have `v-card-actions` with **`pa-5 border-t`** and **Save / Close** order as above. An update dialog with a view uses **Save / View / Close**.
- [ ] **Create/update** dialogs follow **[`FORM-UI-UX.md`](./FORM-UI-UX.md)** (`v-form`, **`validate-on="input lazy"`**, rules, submit, in-dialog mutation errors; no per-field **`input eager`** that fires validation on open).
- [ ] Save/Close use **tonal + rounded-pill** per section 2; **Close** uses **`color="secondary"`**.
- [ ] Success snackbar: **top right**, **pill**, **2500ms**, **icon + `successMessage`** (English copy).
- [ ] If the page has mutations/async actions: error snackbar **§3b** — **title + description**, **`rounded="lg"`** (not pill), **`timeout="4000"`**; FE titles in English; description from `error?.message` unchanged.
- [ ] Table status follows **text + success** pattern where relevant.
- [ ] Tables use **`crud-tbl`** and do not add extra toolbar box-shadow.
- [ ] New **`v-data-table` / `v-data-table-server`** tables rely on global **compact density** (**§5a**); only set a different **`density`** when the design explicitly needs more vertical space.
- [ ] Row action menus (kebab dropdown) follow compact pattern in **§5a-1** (`min-width="168"`, item `min-height="30"`, icon `size="16"`, compact title text).
- [ ] **Plain vs paginated** table pattern follows **§5b** (matches backend query).
- [ ] **Force Delete** dialog footer matches §7: **`v-spacer`** → **`Force Delete`** → **`Close`** (no **Cancel**).
- [ ] Page navigation uses the book overlay until the destination page appears. Forms and views keep skeleton. Tables keep table loading. Every AJAX **`v-btn`** shows **`:loading`**. Other in-page data loads use the top-right spinner unless a button is already loading. **`v-list-item`** actions stay list items. Polling stays silent (**Loading**).
- [ ] Desktop Search and toolbar buttons sit on the right. Messages Search and Compose stay on the right. Mail and Draft sit at the top of the thread list, aligned to the left. Below 960px, Search is full width with toolbar padding off the table border, the Job queues Queue select and Application logs File select are full width, toolbar buttons stay on the right while a label is still visible, a group whose buttons are all icon-only moves to the left, labeled icon buttons keep their label while the row still has room, Settings stays in the header and is not repeated in the overflow menu, overflow chips stay full labeled badges stacked on the right of the overflow panel, the bell sits on the right with the profile avatar and stays borderless like the desktop bell, the overflow panel, profile menu, and notification menu share the header width and side edges, the overflow panel sits 8px below the header, the profile and notification menus open below that panel without covering it, the profile close control keeps a single border, dialogs are full width, and cards stay inside the page margin (**§0a**, **§0f**, **§0l**).

---

## 7. Delete vs Force Delete

For resources with soft delete (`users`, `units`, `tenants`), use:

- **Delete** = soft delete (GraphQL: `usersDelete`, `unitsDelete`, `tenantsDelete`). Confirm dialog title e.g. **`Delete User`** / **`Delete Unit`** / **`Delete Tenant`**; primary button **`Delete`** (`color="warning"` …); dismiss **`Close`** (`color="secondary"` `variant="tonal"` `rounded-pill`) on the **far right**, after **`v-spacer`** + **`Delete`**.
- **Force Delete** appears only in **trashed / deleted** lists (not on active lists). GraphQL: `usersForceDelete`, `unitsForceDelete`, `tenantsForceDelete`.
- Before force delete, show a confirmation dialog explaining permanent removal and that related rows follow DB FK rules (`CASCADE` may remove children; `RESTRICT` may cause the server to reject the operation).
- **Force Delete dialog footer (must match soft-delete dialog layout):** **`v-spacer`** → **`Force Delete`** → **`Close`**. Same horizontal order as **Delete** dialogs: primary action first (after spacer), **Close** last on the right. **`Force Delete`:** `color="error"` `variant="tonal"` `class="px-4 rounded-pill"` `:loading="actionLoading"`. **`Close`:** `color="secondary"` `variant="tonal"` `class="px-4 rounded-pill"` `:disabled="actionLoading"` — same as all dialog **Close** buttons (neutral dismiss; do not use `error` for **Close**). **Do not** use a **Cancel** button here. Do not label the primary button “Delete” for this flow; it must read **Force Delete**.
- Backend rules (validation, permissions, FK behavior, soft-delete state) live in **`web-be/docs/FORCE-DELETE-POLICY.md`**.

---

*Last aligned: all dialog **Close** / **Close Dialog** buttons use **`secondary` + `tonal`** on Users, Units, and Tenants; Spike demos `DialogsNested`, `DialogsScrollable`, `DialogsForm`, `DialogsTransitions`, `DialogsActivator`; samples `AddNote`, `AddTask`. Role permissions are a page (§0c), not a dialog. Force Delete footer = **Close** not Cancel; English copy and snackbar patterns unchanged. **§5a** documents global **compact** data tables (`plugins/vuetify.ts` + `assets/scss/components/_VTable.scss`), and **§5a-1** documents compact row action menus across Users/Units/Tenants/User role scopes.*
