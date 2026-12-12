import { SignalWatcher } from "@lit-labs/signals";
import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import type { McAdminShell } from "../../components/mc-admin-shell/McAdminShell.js";
import type { PageView } from "../../protocol/admin-protocol.js";
import { ownLinkOf } from "../../shared/links.js";
import { navPageOf, PATHS, type NavPage, type Route } from "../../shared/route.js";
import { adminStore, goTo, send, startAdmin, text } from "../../store/admin.store.js";

const NAV = (Object.keys(PATHS) as NavPage[]).map((key) => ({ key, label: text.nav[key], href: PATHS[key] }));

/**
 * # Admin app
 * The whole panel: shows the gate or the page the address names, and owns the only link and sign-out listeners. It
 * holds no data; everything it draws is the store's.
 *
 * @element mc-admin-app
 */
export class McAdminApp extends SignalWatcher(LitElement) {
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

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const name = adminStore.serverName.get();
    const heading = adminStore.gate.get() === "open" ? this.#headingOf(adminStore.route.get()) : "";
    document.title = [heading, name || text.signIn.title].filter(Boolean).join(" · ");
    const route = adminStore.route.get();
    const gate = adminStore.gate.get();
    const moved = this.#shownRoute !== null && this.#shownRoute !== route;
    const letIn = gate === "open" && (this.#shownGate === "sign-in" || this.#shownGate === "choose-password");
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

  #headingOf(route: Route): string {
    if (route.page === "missing") return text.missing.title;
    return this.#viewFor(route)?.title ?? text.nav[navPageOf(route) ?? "overview"];
  }

  #page(route: Route): TemplateResult {
    if (route.page === "missing") {
      return html`<mc-admin-page .heading=${text.missing.title} .subtitle=${text.missing.subtitle}></mc-admin-page>`;
    }
    if (route.page === "more") {
      return html`<mc-admin-page .heading=${text.account.title} .subtitle=${text.account.subtitle}>
        <mc-admin-panel><mc-admin-account .user=${adminStore.user.get()}></mc-admin-account></mc-admin-panel>
      </mc-admin-page>`;
    }
    const view = this.#viewFor(route);
    switch (view?.page) {
      case "overview":
        return html`<mc-admin-overview-view .view=${view}></mc-admin-overview-view>`;
      case "people":
        return html`<mc-admin-people-view .view=${view}></mc-admin-people-view>`;
      case "rooms":
        return html`<mc-admin-rooms-view .view=${view}></mc-admin-rooms-view>`;
      case "room":
        return html`<mc-admin-room-view .view=${view}></mc-admin-room-view>`;
      default:
        return html`<mc-admin-page .heading=${this.#headingOf(route)}>
          <mc-empty-state .message=${text.loading}></mc-empty-state>
        </mc-admin-page>`;
    }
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
        ></mc-admin-sign-in-view>`;
      case "choose-password":
        return html`<mc-admin-choose-password-view .state=${adminStore.form.get()}></mc-admin-choose-password-view>`;
      case "open":
        return html`<mc-admin-shell
          .serverName=${serverName}
          .address=${location.host}
          .items=${NAV}
          .current=${navPageOf(route) ?? ""}
          .offline=${adminStore.offline.get()}
        >
          <mc-admin-account slot="account" onink .user=${adminStore.user.get()}></mc-admin-account>
          ${this.#page(route)}
        </mc-admin-shell>`;
    }
  }
}
