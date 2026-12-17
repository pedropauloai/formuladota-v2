import { createElement as h, Fragment, type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import { SettingsPopup } from "./settings-popup";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => {
    const label = key.split(".")[1];
    return pt.topbar[label as keyof typeof pt.topbar] ?? key;
  },
}));
vi.mock("@/app/login/actions", () => ({ signOut: "/logout" }));
vi.mock("@/lib/auth/preview-mode", () => ({ togglePreviewMode: "/preview-mode" }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: ComponentProps<"a">) => h("a", props) }));
vi.mock("@/components/i18n/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("./sound-settings", () => ({ SoundSettings: () => null }));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: {
    Root: ({ children }: { children: ReactNode }) => h(Fragment, null, children),
    Trigger: (props: ComponentProps<"button">) => h("button", props),
    Title: ({ children }: { children: ReactNode }) => h("h2", null, children),
    Content: ({ children }: { children: ReactNode }) => h("section", { role: "dialog" }, children),
  },
}));

function markup(realIsAdmin: boolean, previewActive: boolean) {
  return renderToStaticMarkup(h(SettingsPopup, { realIsAdmin, previewActive }));
}

describe("modo de visualização nas configurações", () => {
  it("mostra uma só ação, dentro das configurações, para o admin real", () => {
    const html = markup(true, false);
    const dialog = html.slice(html.indexOf('role="dialog"'));
    expect(html.match(/data-preview-mode=/g)).toHaveLength(1);
    expect(dialog).toContain('action="/preview-mode"');
    expect(dialog).toContain(pt.topbar.previewAsUserAria);
    expect(dialog).not.toContain(pt.topbar.previewBackAria);
  });

  it("mantém a saída no modal e sinaliza a engrenagem com o preview ativo", () => {
    const html = markup(true, true);
    const dialog = html.slice(html.indexOf('role="dialog"'));
    expect(html.slice(0, html.indexOf('role="dialog"'))).toContain("text-warning");
    expect(dialog).toContain('action="/preview-mode"');
    expect(dialog).toContain(pt.topbar.previewBackAria);
    expect(dialog).not.toContain(pt.topbar.previewAsUserAria);
  });

  it.each([false, true])("não mostra a ação a usuário comum mesmo com preview=%s", (previewActive) => {
    const html = markup(false, previewActive);
    expect(html).not.toContain('action="/preview-mode"');
    expect(html).not.toContain('data-preview-mode');
    expect(html).toContain('action="/logout"');
  });
});
