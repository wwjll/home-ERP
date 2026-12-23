import { post, patch, remove } from '../data/api-client';
import { applyPreferences, T } from '../i18n/preferences';
import { allowed } from '../shared/fields.js';
import { shipmentSelection } from './boxEvents.js';
import { confirmTyped } from './dialogs.js';
import { current } from './inputs.js';

export function createButtons(ctx) {
  const { root, render, signIn, showLogin, signInState } = ctx;
  async function newPassword() {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML = `<form class="form"><h2>${T('重置密码', 'Reset password')}</h2><label class="field"><span class="lbl">${T('新密码', 'New password')}</span>
      <input class="input" name="password" type="password" minlength="${ctx.actor?.passwordMin ?? 8}" required autocomplete="new-password"></label>
      <div class="form-foot"><button type="button" class="btn">${T('取消', 'Cancel')}</button><button type="submit" class="btn primary">${T('重置', 'Reset')}</button></div></form>`;
    document.body.append(dialog);
    const value = await new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(null), { once: true });
      dialog.querySelector('button[type=button]').addEventListener('click', () => dialog.close());
      dialog.querySelector('form').addEventListener('submit', (event) => {
        event.preventDefault();
        resolve(new FormData(dialog.querySelector('form')).get('password'));
        dialog.close();
      });
      dialog.showModal();
    });
    dialog.remove();
    return value;
  }

  const buttons = {
    // INV-08: the partner (or an admin acting as the partner) switches a stock line's settled marker from the expanded stock lines.
    async 'toggle-settled'(element) {
      const settled = !element.dataset.value;
      await patch('/stock-lines/' + encodeURIComponent(element.dataset.id), { settled });
      return settled ? T('已标为已结算。', 'Marked settled.') : T('已标为未结算。', 'Marked unsettled.');
    },
    async 'unlink-stock'(element) {
      await remove('/records/' + encodeURIComponent(element.dataset.id) + '/stock/' + encodeURIComponent(element.dataset.line));
      return T('已移除关联。', 'Stock unlinked.');
    },
    async 'delete-field'(element) {
      const name = element.dataset.name;
      const count = Number(element.dataset.count || 0);
      // CF-09: deleting a column is a second confirmation; Delete stays disabled until the column name is typed.
      if (!(await confirmTyped(T(`删除“${name}”列`, `Delete the "${name}" column`),
        T(`这一列在所有工单里已填的 ${count} 个值会一起删除，无法恢复。`,
          `Its ${count} filled ${count === 1 ? 'value' : 'values'} on every order are deleted too and cannot be restored.`), name))) return null;
      const { deleted } = await remove('/order-fields/' + element.dataset.id);
      return T(`已删除“${name}”列，清除了 ${deleted} 个值。`, `Deleted "${name}" and ${deleted} ${deleted === 1 ? 'value' : 'values'}.`);
    },
    async pref(element) {
      const change = { [element.dataset.key]: element.dataset.value };
      applyPreferences(change);
      if (ctx.actor) {
        Object.assign(ctx.actor, change);
        await patch('/auth/preferences', change);
      }
      return '';
    },
    async logout() {
      await post('/auth/logout');
      ctx.actor = undefined;
    },
    async 'login-mode'(button) {
      const typed = root.querySelector('.login-card [name=identifier], .login-card [name=username]')?.value.trim();
      Object.assign(signInState, { mode: button.dataset.mode, notice: '', ...(typed ? { identifier: typed } : {}) });
      await showLogin();
      root.querySelector('.login-card input:not([value]), .login-card input[value=""]')?.focus();
      return null;
    },
    // AUTH-13: the reply is the same whether or not the account exists, so the notice says "if".
    async 'send-code'(button) {
      const element = button.closest('form');
      const input = element.querySelector('[name=identifier]');
      const identifier = input.value.trim();
      if (!identifier) {
        input.reportValidity();
        return null;
      }
      await post('/auth/code', { identifier, purpose: element.dataset.mode === 'reset' ? 'reset' : 'signIn' });
      const notice = T('如果这个账户绑定了邮箱，验证码已发送，10 分钟内有效。', 'If this account has an email, a code was sent. It expires in 10 minutes.');
      Object.assign(signInState, { identifier, notice, cooldownUntil: Date.now() + 60_000 });
      let status = element.querySelector('p[role=status]');
      if (!status) {
        status = Object.assign(document.createElement('p'), { className: 't-xs c3' });
        status.setAttribute('role', 'status');
        element.querySelector('button[type=submit]').before(status);
      }
      status.textContent = notice;
      element.querySelector('[name=code]').focus();
      return null;
    },
    async 'cancel-email'() {
      await remove('/auth/email/pending');
      return T('已取消验证链接。', 'Verification link cancelled.');
    },
    // AUTH-15: an admin can remove someone's email, for example after they lose the mailbox, but cannot add one for them.
    async 'remove-email'(element) {
      if (!confirm(T(`解绑 ${element.dataset.email}？解绑后这个账户只能用密码登录。`, `Remove ${element.dataset.email}? The account can then only sign in with its password.`))) return null;
      await remove('/people/' + element.dataset.id + '/email');
      return T('邮箱已解绑。', 'Email removed.');
    },
    async 'act-as'(element) {
      await post('/auth/act-as', { userId: element.dataset.id });
      await signIn();
      // PTN-03: the floating control keeps the current page unless the partner cannot open it.
      if (element.dataset.stay === undefined || !allowed(ctx.actor, current()[0] || 'overview')) history.pushState(null, '', '#overview');
      // The acting notice renders as a pop-up card next to the floating button (components/auth.js).
      ctx.flash = { acting: true, text: T(`已切换到 ${element.dataset.name}，现在的操作都会记为你代其操作。`, `You are now acting as ${element.dataset.name}. Changes are recorded as made on their behalf.`) };
      await render();
      return null;
    },
    async 'act-stop'() {
      const name = ctx.actor.alias;
      await remove('/auth/act-as');
      await signIn();
      return T(`已结束代 ${name} 操作。`, `You stopped acting as ${name}.`);
    },
    async 'delete-file'(element) {
      const message = element.classList.contains('box-delete')
        ? T('删除这张箱唛？删除后无法恢复。', 'Delete this label? This cannot be undone.')
        : T('删除这个附件？', 'Delete this attachment?');
      if (!confirm(message)) return null;
      await remove('/files/' + element.dataset.id);
      return T('文件已删除。', 'File deleted.');
    },
    async 'release-box'(element) {
      if (!confirm(T('解除这一箱？箱内库存会释放为可用，这一箱会从计划中移除。', 'Release this box? Its stock becomes available and the box leaves the plan.'))) return null;
      await post(`/shipping-plans/${encodeURIComponent(element.dataset.plan)}/boxes/${encodeURIComponent(element.dataset.id)}/release`, { confirmed: true });
      return T('已解除装箱，库存已释放为可用。', 'Box released; its stock is available again.');
    },
    async 'shipment-selection'(element) {
      const { plan, id, name, op, state, version } = element.dataset;
      const { boxIds, units } = shipmentSelection(element.closest('[data-shipment-group]'));
      if (!boxIds.length) return null;
      const count = boxIds.length;
      const selected = T(`${count} 箱（共 ${units} 件）`, `${count} ${count === 1 ? 'box' : 'boxes'} (${units} units)`);
      const prompt = op === 'complete'
        ? T(`确认完成「${name}」选中的 ${selected}？将从在库数量中扣除这批货物。`, `Complete ${selected} in “${name}” and deduct them from on-hand stock?`)
        : op === 'restore'
          ? T(`将选中的 ${selected} 恢复到「${name}」继续送仓？库存数量不变。`, `Restore ${selected} to “${name}” for processing? Stock levels will stay the same.`)
          : state === 'completed'
            ? T(`确认「${name}」选中的 ${selected} 仍在仓库？转回计划后库存恢复为已装箱。`, `Are the selected ${selected} in “${name}” still in the warehouse? Return them to the plan as boxed stock?`)
            : T(`将「${name}」选中的 ${selected} 转回计划？`, `Return ${selected} from “${name}” to the plan?`);
      if (!confirm(prompt)) return null;
      try {
        await post(`/shipping-plans/${encodeURIComponent(plan)}/batches/${encodeURIComponent(id)}/actions`,
          { action: op, from: state, confirmed: true, updatedAt: Number(version), boxIds });
      } catch (error) {
        if (error.status === 409) throw new Error(T('批次或库存已变动，请重新核对并勾选。', 'The batch or stock changed. Review and select the boxes again.'));
        throw error;
      }
      if (op === 'restore') return T(`已恢复送仓 ${selected}。`, `Restored ${selected} to processing.`);
      if (op === 'complete') return T(`已完成出库 ${selected}。`, `Shipped ${selected}.`);
      return T(`已转回计划 ${selected}。`, `Returned ${selected} to the plan.`);
    },
    async 'take-backup'() {
      await post('/backups');
      return T('已完成备份。', 'Backup taken.');
    },
    async revoke(element) {
      await remove('/auth/sessions/' + element.dataset.id);
      return T('已移除该登录设备。', 'Session revoked.');
    },
    async reset(element) {
      const password = await newPassword();
      if (!password) return null;
      await patch('/people/' + element.dataset.id, { password });
      return T('密码已重置，该账户的其他设备已退出登录。', 'Password reset. Other sessions were signed out.');
    },
    async activate(element) {
      const active = element.dataset.active !== 'true';
      if (!confirm(active ? T('启用这个账户？', 'Activate this account?') : T('停用这个账户并让它退出登录？', 'Deactivate this account and sign it out?'))) return null;
      await patch('/people/' + element.dataset.id, { active });
      return active ? T('账户已启用。', 'Account activated.') : T('账户已停用。', 'Account deactivated.');
    },
  };
  return buttons;
}
