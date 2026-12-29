/**
 * Small dialogs around stacks and folders, in the shared Domla look.
 * @module apps/stack-dialogs
 */
import { I18N_PREFIX, LIMITS } from "../constants.mjs";
import { StackStore } from "../tracker/stack-store.mjs";

const { DialogV2 } = foundry.applications.api;

export class StackDialogs {
  /**
   * Ask for the name of a stack.
   * @param {{title: string, name?: string}} data  `title` is an i18n key below the prefix.
   * @returns {Promise<string|null>}  Null when cancelled; may be empty.
   */
  static async stackName({ title, name = "" }) {
    return DialogV2.prompt({
      classes: ["domla"],
      window: { title: `${I18N_PREFIX}.${title}` },
      position: { width: 360 },
      content: StackDialogs.#nameField("Stack.unnamed", name),
      ok: { label: `${I18N_PREFIX}.Form.save`, callback: (_event, button) => button.form.elements.name.value },
      rejectClose: false
    });
  }

  /**
   * Ask for name and colour of a folder.
   * @param {{title: string, name?: string, color?: string}} data
   * @returns {Promise<{name: string, color: string}|null>}
   */
  static async folder({ title, name = "", color = "" }) {
    const t = key => game.i18n.localize(`${I18N_PREFIX}.${key}`);
    const esc = foundry.utils.escapeHTML;
    return DialogV2.prompt({
      classes: ["domla"],
      window: { title: `${I18N_PREFIX}.${title}` },
      position: { width: 360 },
      content: `${StackDialogs.#nameField("Folder.unnamed", name)}
        <div class="form-group">
          <label>${t("Folder.color")}</label>
          <div class="form-fields"><color-picker name="color" value="${esc(color)}"></color-picker></div>
        </div>`,
      ok: {
        label: `${I18N_PREFIX}.Form.save`,
        callback: (_event, button) => ({
          name: button.form.elements.name.value,
          color: button.form.elements.color.value ?? ""
        })
      },
      rejectClose: false
    });
  }

  /**
   * Yes/no question.
   * @param {string} title    i18n key below the prefix.
   * @param {string} message  Localized text (not HTML).
   * @returns {Promise<boolean>}
   */
  static async confirm(title, message) {
    const ok = await DialogV2.confirm({
      classes: ["domla"],
      window: { title: `${I18N_PREFIX}.${title}` },
      content: `<p>${foundry.utils.escapeHTML(message)}</p>`,
      rejectClose: false
    });
    return ok === true;
  }

  /**
   * Ask where a tracker goes.
   * @param {string} currentStack
   * @returns {Promise<{stackId: string, copy: boolean}|null>}  Null when cancelled.
   */
  static async transfer(currentStack) {
    const esc = foundry.utils.escapeHTML;
    const options = StackStore.list()
      .filter(s => s.id !== currentStack)
      .map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`);
    if (!options.length) {
      ui.notifications.info(`${I18N_PREFIX}.Stack.noOther`, { localize: true });
      return null;
    }
    const pick = copy => (_event, button) => ({ stackId: button.form.elements.stack.value, copy });
    const result = await DialogV2.wait({
      classes: ["domla"],
      window: { title: `${I18N_PREFIX}.Card.transfer` },
      position: { width: 400 },
      content: `<div class="form-group"><label>${game.i18n.localize(`${I18N_PREFIX}.Stack.target`)}</label>
        <div class="form-fields"><select name="stack">${options.join("")}</select></div></div>`,
      buttons: [
        { action: "move", label: `${I18N_PREFIX}.Stack.move`, icon: "fa-solid fa-arrow-right", default: true, callback: pick(false) },
        { action: "copy", label: `${I18N_PREFIX}.Stack.copy`, icon: "fa-solid fa-copy", callback: pick(true) }
      ],
      rejectClose: false
    });
    return result && typeof result === "object" ? result : null;
  }

  static #nameField(placeholderKey, value) {
    const esc = foundry.utils.escapeHTML;
    return `<div class="form-group">
      <label>${game.i18n.localize(`${I18N_PREFIX}.Form.name`)}</label>
      <div class="form-fields"><input type="text" name="name" value="${esc(value)}" maxlength="${LIMITS.MAX_NAME}"
        placeholder="${esc(game.i18n.localize(`${I18N_PREFIX}.${placeholderKey}`))}" autofocus></div>
    </div>`;
  }
}
