import { SignalWatcher } from "@lit-labs/signals";
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { AdminAnswerDetail } from "../../components/mc-admin-dialog/mc-admin-dialog.types.js";
import type { McAdminShell } from "../../components/mc-admin-shell/McAdminShell.js";
import type { PageView } from "../../protocol/admin-protocol.js";
import { ownLinkOf } from "../../shared/links.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { navPageOf, PATHS, type NavPage, type Route } from "../../shared/route.js";
import { adminStore, goTo, send, startAdmin, text } from "../../store/admin.store.js";

const IN_MORE: readonly NavPage[] = ["content", "admins"];

const NAV = (Object.keys(PATHS) as NavPage[]).map((key) => ({
  key,
  label: text.nav[key],
  href: PATHS[key],
  // A phone's foot has no room for more than six: these are under More there.
  inMore: IN_MORE.includes(key),
}));

/**
 * # Admin app
 * The whole panel: shows the gate or the page the address names, and owns the only link and sign-out listeners. It
 * holds no data; everything it draws is the store's.
 *
 * @element mc-admin-app
 */
export class McAdminApp extends SignalWatcher(LitElement) {
  static override styles = [PageLinkStyles];

  #stop: (() => void) | null = null;
  #shownRoute: Route | null = null;
  #shownGate = adminStore.gate.get();

  override connectedCallback(): void {
    super.connectedCallback();
    this.#stop ??= startAdmin();
    this.addEventListener("click", this.#follow);
    this.addEventListener("mc-admin-sign-out", this.#signOut);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("click", this.#follow);
    this.removeEventListener("mc-admin-sign-out", this.#signOut);
    this.#stop?.();
    this.#stop = null;
  }

  #follow = (event: MouseEvent): void => {
    const path = ownLinkOf(event);
    if (path === null) return;
    event.preventDefault();
    goTo(path);
  };

  #signOut = (): void => send({ type: "sign-out" });

  #about(): { readonly about?: string } {
    const key = adminStore.dialog.get()?.key;
    return key === undefined ? {} : { about: key };
  }

  #answer = ({ detail }: CustomEvent<AdminAnswerDetail>): void =>
    send(
      detail.yes
        ? {
            type: "confirm",
            block: detail.block,
            ...this.#about(),
            ...(detail.values ? { values: detail.values } : {}),
          }
        : { type: "ask", question: null },
    );

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const name = adminStore.serverName.get();
    const heading = adminStore.gate.get() === "open" ? this.#headingOf(adminStore.route.get()) : "";
    document.title = [heading, name || text.signIn.title].filter(Boolean).join(" · ");
    const route = adminStore.route.get();
    const gate = adminStore.gate.get();
    const moved = this.#shownRoute !== null && this.#shownRoute !== route;
    const letIn = gate === "open" && this.#shownGate !== "open" && this.#shownGate !== "loading";
    this.#shownRoute = route;
    this.#shownGate = gate;
    if (!moved && !letIn) return;
    // As a loaded page would: start at its top, with the reader at its start.
    window.scrollTo(0, 0);
    this.renderRoot.querySelector<McAdminShell>("mc-admin-shell")?.focusMain();
  }

  /** The newest view, unless it is still the page before this one's. */
  #viewFor(route: Route): PageView | null {
    const view = adminStore.view.get();
    return view?.page === route.page ? view : null;
  }

  /** The network, the content, the admins and the settings are an owner's: to anyone else there are no such pages. */
  #mayOpen(page: Route["page"]): boolean {
    const owners = page === "settings" || page === "network" || page === "content" || page === "admins";
    return !owners || (adminStore.user.get()?.owner ?? false);
  }

  #headingOf(route: Route): string {
    if (route.page === "missing" || !this.#mayOpen(route.page)) return text.missing.title;
    return this.#viewFor(route)?.title ?? text.nav[navPageOf(route) ?? "overview"];
  }

  #page(route: Route): TemplateResult {
    if (route.page === "missing" || !this.#mayOpen(route.page)) {
      return html`<mc-admin-page .heading=${text.missing.title} .subtitle=${text.missing.subtitle}></mc-admin-page>`;
    }
    if (route.page === "more") {
      return html`<mc-admin-page .heading=${text.account.title} .subtitle=${text.account.subtitle}>
        <mc-admin-panel><mc-admin-account password .user=${adminStore.user.get()}></mc-admin-account></mc-admin-panel>
        ${IN_MORE.filter((key) => this.#mayOpen(key)).map(
          (key) => html`<mc-admin-panel><a href=${PATHS[key]}>${text.nav[key]}</a></mc-admin-panel>`,
        )}
      </mc-admin-page>`;
    }
    const view = this.#viewFor(route);
    // The dialog says what was wrong with its own answer.
    const error = adminStore.dialog.get() ? "" : adminStore.form.get().error;
    switch (view?.page) {
      case "overview":
        return html`<mc-admin-overview-view .view=${view}></mc-admin-overview-view>`;
      case "people":
        return html`<mc-admin-people-view .view=${view} .error=${error}></mc-admin-people-view>`;
      case "rooms":
        return html`<mc-admin-rooms-view .view=${view} .state=${adminStore.form.get()}></mc-admin-rooms-view>`;
      case "room":
        return html`<mc-admin-room-view
          .view=${view}
          .error=${error}
          .state=${adminStore.form.get()}
        ></mc-admin-room-view>`;
      case "admins":
        return html`<mc-admin-admins-view
          .view=${view}
          .error=${error}
          .done=${adminStore.dialog.get() ? "" : adminStore.form.get().done}
        ></mc-admin-admins-view>`;
      case "content":
        return html`<mc-admin-content-view
          .view=${view}
          .state=${adminStore.form.get()}
          .storing=${adminStore.storing.get()}
          .stored=${adminStore.stored.get()}
        ></mc-admin-content-view>`;
      case "network":
        return html`<mc-admin-network-view .view=${view} .state=${adminStore.form.get()}></mc-admin-network-view>`;
      case "settings":
        return html`<mc-admin-settings-view
          .view=${view}
          .state=${adminStore.form.get()}
          .branding=${adminStore.branding.get()}
          .work=${adminStore.picturing.get()}
          .result=${adminStore.pictured.get()}
        ></mc-admin-settings-view>`;
      default:
        return html`<mc-admin-page .heading=${this.#headingOf(route)}>
          <mc-empty-state .message=${text.loading}></mc-empty-state>
        </mc-admin-page>`;
    }
  }

  #dialog() {
    const view = adminStore.dialog.get();
    if (!view) return nothing;
    const { busy, error } = adminStore.form.get();
    // A new one when a question gives way to what it made (a form or a yes to a one-time password), so it takes the
    // focus afresh; never for a newer view of the same question, whose ticks and focus stay as they are.
    return keyed(
      view.secret ? "secret" : view.form ? "form" : "ask",
      html`<mc-admin-dialog
        .view=${view}
        .busy=${busy}
        .error=${error}
        .state=${adminStore.form.get()}
        @mc-admin-answer=${this.#answer}
      ></mc-admin-dialog>`,
    );
  }

  override render() {
    const serverName = adminStore.serverName.get();
    const route = adminStore.route.get();
    switch (adminStore.gate.get()) {
      case "broken":
        return html`<mc-admin-gate
          .address=${location.host}
          .heading=${text.signIn.title}
          .intro=${text.noWorker}
        ></mc-admin-gate>`;
      case "loading":
        return adminStore.offline.get()
          ? html`<mc-admin-gate
              .address=${location.host}
              .heading=${text.signIn.title}
              .intro=${text.error.offline}
            ></mc-admin-gate>`
          : nothing;
      case "sign-in":
        return html`<mc-admin-sign-in-view
          .state=${adminStore.form.get()}
          .serverName=${serverName}
          .branding=${adminStore.branding.get()}
        ></mc-admin-sign-in-view>`;
      case "choose-password":
        return html`<mc-admin-choose-password-view
          .state=${adminStore.form.get()}
          .setup=${adminStore.user.get()?.toSetUp ?? false}
        ></mc-admin-choose-password-view>`;
      case "setup": {
        const setup = adminStore.setup.get();
        if (setup) {
          return html`<mc-admin-setup-view
            .view=${setup}
            .state=${adminStore.form.get()}
            .branding=${adminStore.branding.get()}
            .work=${adminStore.picturing.get()}
            .result=${adminStore.pictured.get()}
          ></mc-admin-setup-view>`;
        }
        return html`<mc-admin-gate
          wide
          .address=${location.host}
          .heading=${serverName}
          .intro=${adminStore.offline.get() ? text.error.offline : text.loading}
        ></mc-admin-gate>`;
      }
      case "open":
        return html`<mc-admin-shell
            .serverName=${serverName}
            .address=${location.host}
            .items=${NAV.filter(({ key }) => this.#mayOpen(key))}
            .current=${navPageOf(route) ?? ""}
            .offline=${adminStore.offline.get()}
          >
            <mc-admin-account slot="account" onink .user=${adminStore.user.get()}></mc-admin-account>
            ${this.#page(route)}
          </mc-admin-shell>
          ${this.#dialog()}`;
    }
  }
}
