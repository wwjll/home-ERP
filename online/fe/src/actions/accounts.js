import { post, patch } from '../data/api-client';
import { T } from '../i18n/preferences';
import { homeValues, withoutBlanks, addressError, linkGone, takenEmail } from './inputs.js';

export function accountsForms(ctx) {
  const { signIn, signInState } = ctx;
  const forms = {
    async login(_form, data) {
      await post('/auth/login', Object.fromEntries(data));
      Object.assign(signInState, { mode: 'password', identifier: '', notice: '' });
      await signIn();
    },
    // AUTH-13 and AUTH-14: a code signs in; on the reset tab it also sets the new password.
    async 'login-code'(element, data) {
      const { identifier, code, password } = Object.fromEntries(data);
      const reset = element.dataset.mode === 'reset';
      signInState.identifier = identifier.trim();
      try {
        await post('/auth/code/sign-in', { identifier: identifier.trim(), code: code.trim(), ...(reset ? { password } : {}) });
      } catch (error) {
        if (error.status === 401) throw new Error(T('验证码不正确或已过期。', 'Incorrect or expired code.'));
        throw error;
      }
      Object.assign(signInState, { mode: 'password', identifier: '', notice: '', cooldownUntil: 0 });
      await signIn();
      if (reset) return T('密码已重置，其他设备已退出登录。', 'Password reset. Other devices were signed out.');
    },
    async 'confirm-email'(element) {
      const { token } = element.dataset;
      try {
        const { email } = await post('/auth/email/confirm', { token });
        ctx.confirmedLink = { token, email };
      } catch (error) {
        if (error.status === 409) throw new Error(takenEmail());
        if (error.status === 404) throw new Error(linkGone());
        throw error;
      }
      return '';
    },
    // AUTH-11 and AUTH-12: the link goes to the new address; the current password guards the change.
    async email(_form, data) {
      const email = data.get('email').trim();
      try {
        await post('/auth/email', { email, currentPassword: data.get('currentPassword') });
      } catch (error) {
        const known = {
          'Incorrect current password': T('当前密码不正确。', 'Incorrect current password.'),
          'Another account already uses this email': takenEmail(),
          'This is already your sign-in email': T('这已经是你的登录邮箱。', 'This is already your sign-in email.'),
          'Wait a minute before sending another link': T('请等一分钟再重新发送。', 'Wait a minute before sending another link.'),
          'The email could not be sent. Try again later.': T('邮件没有发出去，请稍后再试。', 'The email could not be sent. Try again later.'),
        };
        throw new Error(known[error.message] ?? error.message);
      }
      return T(`验证链接已发送到 ${email}，请在 24 小时内打开。`, `A verification link was sent to ${email}. Open it within 24 hours.`);
    },
    async product(_form, data) {
      try {
        await post('/products', withoutBlanks(Object.fromEntries(data), ['importedAt']));
      } catch (error) {
        if (error.status === 409) throw new Error(T('这个编码已存在。', 'This code already exists.'));
        if (error.message === 'Enter both category translations') throw new Error(T('请填写分类的中英文名称，或将两项都留空。', 'Enter the category in both languages or leave both fields blank.'));
        throw error;
      }
      return T('产品已添加。', 'Product added.');
    },
    async 'edit-product'(element, data) {
      try {
        await patch('/products/' + element.dataset.id, Object.fromEntries(data));
      } catch (error) {
        if (error.status === 409) throw new Error(T('这个编码已被其他产品使用。', 'Another product already uses this code.'));
        if (error.message === 'Enter both category translations') throw new Error(T('请填写分类的中英文名称，或将两项都留空。', 'Enter the category in both languages or leave both fields blank.'));
        throw error;
      }
      return T('产品已更新。', 'Product updated.');
    },
    async 'add-warehouse'(element, data) {
      await post('/warehouses', { partnerId: element.dataset.id, home: homeValues(element) }).catch((error) => { throw addressError(error); });
      return T('家庭仓已添加。', 'Home warehouse added.');
    },
    async 'edit-warehouse'(element, data) {
      await patch('/warehouses/' + element.dataset.id, homeValues(element)).catch((error) => { throw addressError(error); });
      return T('家庭仓已更新。', 'Home warehouse updated.');
    },
    async 'edit-account'(element, data) {
      try {
        await patch('/people/' + element.dataset.id, Object.fromEntries(data));
      } catch (error) {
        if (error.status === 409) throw new Error(T('已有其他账户使用这个显示名。', 'Another account already uses this alias.'));
        throw error;
      }
      return T('账户已更新。', 'Account updated.');
    },
    async people(element, data) {
      const input = { role: data.get('role'), alias: data.get('alias'), username: data.get('username'), password: data.get('password') };
      if (input.role === 'partner') input.warehouses = [...element.querySelectorAll('[data-homes] [data-home]')].map(homeValues);
      await post('/people', input).catch((error) => {
        if (error.status === 409) throw new Error(T('这个用户名已被使用。', 'That username is already taken.'));
        throw addressError(error);
      });
      return T('账户已创建。', 'Account created.');
    },
    async password(_form, data) {
      await post('/auth/password', Object.fromEntries(data));
      return T('密码已修改，其他设备已退出登录。', 'Password changed. Other sessions were signed out.');
    },
  };
  return forms;
}
