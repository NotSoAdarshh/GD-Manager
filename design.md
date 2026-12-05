# GD Dental Lab web app design

**First-release UI specification · Frontend 1.4.0 · Updated 5 December 2026 · Operate**

The register is the home screen for invited lab staff. At reception, entering a case should feel like filling in a short work slip. At the bench, the case number, due date and next action should be visible together. Use a pure black canvas, dark neutral surfaces and restrained controls.

[Project workflow and scope](./pr.md)

## Dark theme

Use a pure black page canvas with a near-black navigation rail and dark neutral panels. Reserve raised surfaces for grouping controls or opening a menu. Use bright neutral text for the main action and keep saturated color for status, urgency and focus. Put the lab name in the navigation, and use dividers and spacing to organize the register.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#000000` | Page background and register |
| `rail` | `#0C0C0C` | Desktop sidebar and mobile account header |
| `surface` | `#161616` | Form groups, case cards, dialogs and mobile bottom navigation |
| `hover` | `#202020` | Hovered rows and controls |
| `selected` | `#2A2A2A` | Current navigation item and selected filters |
| `divider` | `#303030` | Decorative separators |
| `control-border` | `#828282` | Input and outlined control boundaries |
| `text` / `text-secondary` | `#F2F2F2` / `#B4B4B4` | Primary content and supporting information |
| `action` / `action-ink` | `#ECECEC` / `#0C0C0C` | Primary button fill and text |
| `focus` | `#9DBFFF` | Two-pixel focus ring with a two-pixel gap |

Use system sans-serif throughout. Body and controls use 14/20 px, metadata 13/18 px, section headings 18/24 px and page titles 24/32 px. Phone form inputs use 16/22 px. Use tabular numerals for case numbers, dates and quantities so rows scan evenly.

Use a spacing scale of 4, 8, 12, 16, 24 and 32 px. Use 6 px radius on buttons and inputs, 10 px on panels and dialogs, and pill shapes for compact labels and date filters. Pair icons with text for common actions. Keep icon size and stroke consistent. Use the same tokens and React components on all routes, including sign-in, and let the narrow layout inherit the same system.

| Status or signal | Foreground / background | Display |
| --- | --- | --- |
| Received, Delivered, Cancelled | `#D0D0D0` / `#353535` | Use the full status label |
| In production | `#B7CDFF` / `#26354D` | Status label |
| Ready | `#A9E1BF` / `#243A30` | Status label |
| On hold, Due today | `#F3D291` / `#3E321F` | Keep the status and due-date signals in their own places |
| Overdue, validation error | `#FFB4AC` / `#462B2B` | Show urgency beside the due date and error text beside the field |

## Layout and navigation

- **Desktop, 1024 px and wider.** A 216 px left rail holds Dashboard, Register and Doctors, plus Staff for owners. The account footer sits at the bottom of the rail. The content area uses 32 px gutters. Place the page title and primary action above the toolbar. Use the available content width for Register, Staff and settings, and New case. Keep Edit case and linked remake forms capped at 760 px.
- **Tablet, 768–1023 px.** Use a 160 px rail with the same account footer and 24 px content gutters. Combine case number with clinic reference and doctor with clinic in stacked table cells. Keep the due date and status separate.
- **Narrow, below 768 px.** Use 16 px gutters, a signed-in account header above the page content, bottom navigation for Dashboard, Register and Doctors (plus Staff for owners), and one content column. Switch the register to flat stacked case cards. Place additional filters behind a labelled Filters control. Keep the account header on case and doctor forms and hide bottom navigation there. Reserve room for fixed controls and device safe areas, using Capacitor's inset variables on Android with `env(safe-area-inset-*)` as a fallback. In landscape, or when the viewport is shorter than 480 px, let the bottom navigation and Save scroll with the content. The account header stays in the page flow at all narrow sizes.
- **Navigation divider.** Use the divider token for a subtle line below the lab name on desktop and tablet.
- **Floating mobile navigation.** Center the rounded bar with at least 12 px of side clearance, a 12 px gap above the bottom safe area, and a maximum width of 480 px. Use the surface and divider tokens for the bar and the selected token for the current page.
- **Signed-in account.** In the mobile header and desktop or tablet sidebar footer, keep the user’s display name on the left and align the outlined Lucide SquareArrowRightExit button on the right. Give the icon button the accessible name Sign out. Show the Sample data label below the name for sample accounts.

## Screens and task flows

| Screen | Composition and behavior |
| --- | --- |
| Sign in and recovery | Center a simple form, up to 400 px wide, on the black canvas. Show GD Dental Lab, persistent labels, a bright Sign in button and a quiet password recovery link. Put errors beside the relevant input or above the action when the entire request fails. Use the web password form for emailed invitations and password resets. Owners and staff sign in directly with email and password. See Account access below. |
| Register | Place **New case** next to the title. Below it, show a labelled search for case number, clinic reference or doctor, then **Open**, **Due today**, **Overdue** and **All cases**. Keep doctor, state and date filters grouped. Open cases sort by earliest due date. Use one row per case with number, doctor, reference, work summary, due date and status. On narrow layouts, lead with the case number and due date, then show doctor, reference, status and work summary. Use the case number as a keyboard-accessible link. |
| New or edit case | Group **Doctor**, **Work requested** and **Dates** in that order. Within **Doctor**, place **Referring doctor** and **Clinic reference** side by side on desktop New case when doctors are available. Stack those fields below 1024 px. Keep case instructions separate from item notes. Show work type and quantity upfront. Expand tooth or arch, material, shade and instructions within each item. Show the description field when Other is selected. Keep Add item secondary to Save. Inline Add doctor returns to the draft with the new doctor selected and focus back at the doctor field. |
| Case details | Lead with the GD number, doctor, clinic reference, due date and text status. Give the available next step the primary button treatment, such as **Start production** or **Mark delivered**. Group secondary actions separately. Prompt for required reasons in context. Confirm **Mark delivered** in a dialog that names the GD number and doctor. On a closed case, owners find **Reopen case** among the secondary actions, with a required reason. Reopen is unavailable while a linked remake exists, and the reason appears beside the action. Show work items and case instructions before the visible History heading. Link delivered originals and remakes by GD number. |
| History | Use a compact newest-first list. Each entry shows the action, date and time, and staff name. Put reasons and before/after values below their event. Keep the original Received entry reachable through the list. |
| Doctors and profiles | Use the same search, row and empty-state patterns as Register. Show name and clinic first, with contact details on the profile. Each directory row uses the Register’s pencil icon for **Edit**. For owners, active rows also show the circled-slash icon for **Remove**, which asks for confirmation and deactivates the doctor. Stack the controls and give each an accessible name that includes the doctor’s name. On active profiles, **New case** preselects the doctor. On an inactive profile, show **Inactive**, contact details and case history, and hide **New case**. **Create remake** belongs on an eligible delivered case and inherits its doctor. Owner reopen remains on eligible closed cases. Place **Deactivate doctor**, or **Reactivate doctor** on an inactive profile, in the owner’s secondary actions. |
| Staff and settings | Owner-only screen. At 1024 px and wider, place staff access and the live dataset’s access requests in the left column, with **Invite staff** and **Lab settings** in the right column. Stack the panels in one column below 1024 px. Show staff with name, role and active status, using the Register row pattern. **Invite staff** takes email, name and role. **Deactivate staff** or **Reactivate staff** sits in each row’s menu. For the last active owner with a configured password, disable the removal action and explain that another owner must complete setup first. If a concurrent change makes the action invalid, refresh the row and show the same reason. A Lab settings group holds the lab timezone with its own Save button. Use the same form, error and saving patterns as the other screens. |

### Account access

- **Invitation.** The email opens **Accept invitation** in the web browser. A deliberate tap verifies the link, then **Set password** applies to the invited account. On success, show **Sign in** and explain that Android users can return to the app. For an expired or used invitation, offer Sign in and direct the recipient to the inviting owner for a fresh link.
- **Password recovery.** From either sign-in screen, accept the email address and show “If this account exists, check your email.” The recovery email opens a web page with **Continue**. Verify that link before showing the password form. An invalid, expired or used link offers **Request new reset link**.
- **Sign in.** Owners and staff sign in using their registered email and password. Opening the register and restored work checks the active account and assigned dataset.

### Reading the register at the bench

Use a consistent column order on desktop. Keep GD number and due date on one line each, allow doctor names and work summaries to wrap, and align dates vertically. On phones, keep the same reading order in every card. This fictional case shows how the two time-sensitive facts fit together on a narrow screen.

```text
GD-000123                  Due 28 Nov
                              Overdue
Dr Rao · Clinic ref C-18
2 crowns                      On hold
```

Use the Overdue color pair on the **Overdue** text beside the date and the amber status treatment on **On hold**. This lets reception find late work while a technician can still see why production stopped. Calculate urgency for open cases using the lab’s calendar date. The server supplies the urgency value, and the device clock plays no part. Delivered and Cancelled show the historical due date and closing status. Returning to the register restores the search, filters, scroll position and focus to the case staff opened.

### Taking in a work slip

Show the clinic alongside each doctor’s name in the picker. When staff choose **Add doctor**, keep the case draft in place and label the doctor form’s action **Save doctor**. Offer matching name and clinic entries before creating a similar doctor. On return, show the selected name and clinic together. Use **Save case** for the separate intake action. If that doctor became inactive during entry, keep the work items and dates, mark the doctor field **Doctor is inactive**, and let staff select another active doctor or resume after owner reactivation.

Keep each item’s work type and quantity visible when its optional fields are collapsed. If validation finds a problem inside a collapsed item, open it before focusing the field. After **Add item**, focus the new work type. After a confirmed intake, display the assigned GD number prominently as selectable text so reception can copy it onto the envelope.

### Updating a case

Use **Start production** for Received, **Mark ready** for In production and **Mark delivered** for Ready. For On hold, name the destination in the resume action, such as **Resume production**. Keep the hold reason beside that action. For owner reopen, show the case number, doctor, destination state and required reason. Reopening a cancelled hold displays its original reason and resume destination. If a remake already exists, show its GD number beside the unavailable reopen action. On a delivered case, present a linked remake as a separate case. Keep History reachable from the case header, even when the work-item list is long.

In History, give the change the first line and the staff member and timestamp the second. For an edit, use explicit labels such as **Previous due date** and **New due date**. On phones, stack the values in that order so the change remains clear when dates wrap or are read aloud.

## Controls and feedback

| Pattern | Design behavior |
| --- | --- |
| Buttons and filters | Use one bright primary button per task area. Secondary actions use an outline or simple text. Use a filled neutral surface plus text emphasis for selection. Mute disabled controls and apply the same focus treatment on every screen. Provide at least 44 px touch targets on narrow layouts. |
| Loading and empty results | Use row-shaped placeholders on initial load. During refresh, keep the current list and filters visible. An empty register offers **New case**. An empty doctor directory offers **Add doctor**. An empty due-today view reads **No open cases due today**. A search with no matches offers to clear the search and active filters. |
| Validation and saving | Display specific field errors and focus the first invalid field on submit. Show **Saving…** on the button while the request is pending. Show **Saved** or the assigned GD number after confirmation. Keep the action area stable when messages appear. |
| Restored draft or uncertain save | After access is verified, restore only that account’s draft. Show **Draft restored** for editable work. If a submitted action has an unknown outcome, keep its values read-only and offer **Retry original save** when online. Show the original GD number on confirmation. A confirmed rejection reopens the draft for correction. If local storage fails, say **Draft could not be saved on this device** and retain the open form. Explicit sign-out explains that local form contents will be cleared. On the same account’s next sign-in, report the result of any interrupted submission before offering a fresh one. |
| Concurrent changes | For stale edits, show **Current record** and **Your draft**, stacked by field on phones. For a stale transition, dismiss the obsolete confirmation, announce **Case changed. Review before continuing.**, show current details and require a fresh action. This applies even when the status text still reads Ready. A new note alone leaves a valid confirmation usable. If reopen or remake loses a concurrent change, refresh the original case and show the reason and linked case if available. Announce outcomes to assistive technology. |
| Overlays and movement | Use compact menus for secondary actions and dialogs for consequential confirmations such as cancellation, marking delivered and reopening a case. Restore focus when an overlay closes. On Android, the Back button closes the topmost overlay or the inline Add doctor form and returns to the draft. Use short 120–180 ms transitions for feedback and honor reduced-motion preferences. |

## Implementation review

- Preview Register, New case, Case details, History, Doctors, Staff, Set password and Sign in at 1440, 900, 360 and 320 px, plus a phone in landscape. Include long doctor names, multiple work items, an overdue case on hold and a delivered case with a linked remake.
- Test keyboard navigation, visible focus and 200% and 400% browser zoom. Check readable status labels, text contrast of at least 4.5:1, and at least 3:1 for essential control boundaries and focus indicators against adjacent surfaces.
- Walk through intake, inline doctor creation, production, delivery and history lookup. Repeat a failed save and a stale edit. Close and reopen the app mid-intake and confirm the draft returns. Press Android Back inside Add doctor and inside a confirmation dialog. As an owner, mark a case delivered, confirm the dialog, then reopen it. On a narrow screen, confirm the keyboard and bottom navigation leave the active field and Save reachable.
- Review each screen against the shared theme tokens. Check hover, selected, disabled, error and loading states wherever the corresponding component appears. With a sample account, confirm the Sample data label appears in the account footer on signed-in screens.
- At phone width, distinguish an overdue held case from a delivered case with the same due date. With a keyboard, find a doctor with a similar name, correct an invalid field in a collapsed item, and return from History to the same register row.
- Change the device timezone and clock, and confirm Due today and Overdue still follow the lab calendar.
- Review the six [first-release regression checks](./pr.md#first-release-regression-checks) on both form factors. Verify what staff see after a lost save response, a stale delivery confirmation, a restored hold, owner access and recovery, a cross-browser password link and doctor deactivation during intake.
