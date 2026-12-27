# Acting as a partner

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| PTN-03 | Admins and the super admin do not own a home warehouse. They can **act as** any active partner with a warehouse without leaving the current page, from a floating **Act as a partner** control at the bottom right of each Workspace and Finance page. Payment confirmations require the actual partner and company accounts (FIN-09). On an outbound record, a warehouse in Statistics or Settlements, or a partner account in Records, one click acts as its partner; on other pages the control opens a list of partners, or acts at once when there is only one. The **Act as a partner** tab of the **Accounts** page also lists them. While acting, the app shows that partner's view with that partner's rights only (admin-only screens are hidden), the floating control names the partner and offers a way back that also stays on the page, and every change is audited with the admin as actor and the partner as "on behalf of". If the current page is not available to the partner, acting opens the overview. Acting ends on return or sign-out. | Must | Stated | Implemented |
| SUP-04 | The super admin and admins can switch to a partner's view and act on the partner's behalf; the audit log records both users. | Must | Stated | Implemented |

## Design

- The **Act as a partner** tab of the **Accounts** page (`#people/acting`)
  lists each active partner with **Act as**. While acting, the floating
  control shows "Acting as <alias>" with **Return to my account**
  (`../ui/style.md`, Acting as a partner).
- The session stores the partner (`sessions.acting_as`). The API resolves the
  request actor to the partner, so every permission and scope check is the
  partner's; the signed-in admin travels along as `operator`. Starting needs
  the `actAs` capability of the signed-in admin; the partner must be active
  and own a warehouse.
- The audit log stores both (`actor` = admin, `on_behalf_of` = partner) and
  the audit screen shows "<admin> for <partner>". Starting and stopping are
  audited (`actAs`, `stopActing` on the partner's user entry).
- Acting as a partner never grants more than the partner has; admin-only
  screens are hidden while active. Preferences, password and sessions in My
  account stay the admin's own. Signing out ends acting.
