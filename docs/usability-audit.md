# Usability audit

Reviewed the running English app at 360px and 1280px. The auth, pending approval,
and team screens had no horizontal overflow at either width. The dashboard's
announcement, schedule, and admin forms are all part of the team screen.

| Screen | Element | Problem | Suggested fix |
|---|---|---|---|
| Sign in / registration | Two forms and their headings | On desktop, “Sign in” and “Create account” look equally important. On a phone, the registration form and its action are far below the sign-in form. Registration does not explain that an account without an invite needs approval. | Keep sign-in primary, visually distinguish account requests, and explain the approval step before registration. Keep the language control at the top. |
| Pending approval | Status heading and explanation | “Awaiting approval” and “administrator” are not plain language. The screen does not say what the person can do while waiting. | State plainly that the request is waiting for team approval and that the person can sign out. Do not promise an approval time that the app cannot guarantee. |
| Team dashboard | Page header and sections | There is no skip link or quick way to move between the long announcement, schedule, and admin sections. | Add a visible-on-focus skip link and keep section headings descriptive. |
| Announcements | “Announcement” field and “Priority” selector | The body field label is ambiguous, and “priority” is system jargon. The form does not say that the post is shared with the team. | Label the body “Message”, use “Importance” with plain options, and clarify who can see a post. Keep one clear publish action. |
| Announcements | Priority badges and dates | Badge values are raw internal labels (“normal”, “urgent”). Dates use US month-first formatting, which is not the local convention. | Show translated status labels and format dates for the selected language and region. |
| Schedule | Create/edit form | “Owner” is unclear for volunteers; “Event date” and “Add to schedule” can be shorter and more direct. Optional notes are not identified as optional. | Use “Date” and “Assigned to”, label notes as optional, and use an action such as “Add event”. |
| Schedule | Each event card | Assignment, editing, and deletion controls are all shown inline, making each repeated card tall on a phone. | Keep labels and controls clear; consider a later interaction design review before changing the current workflow. |
| Team access | Invite form | “Invite”, “Role”, and “Expires” are unfamiliar without context; expiry options are phrased as fragments. | Use short, consistent wording and make each expiry option explicit, for example “Expires in 7 days”. |
| Team access | Approve, revoke, and role controls | These actions have no visible loading or result message. The invite form does provide feedback, so admin actions feel inconsistent. | Add pending, success, and error feedback with a live region before changing these actions in a separate behavior-focused task. |
| All screens | Action feedback | Most forms expose a live region, but it is always `role="status"` even when the returned message is an error. | Keep success messages polite and expose errors as alerts. Translate known server messages without changing response shapes. |
| All screens | Language and content length | The interface is English-only. Longer Armenian labels and user-entered names or titles may wrap differently from the current English examples. | Add a persistent language switch and Armenian-capable typography; allow text to wrap and verify at 320px after translation. |
