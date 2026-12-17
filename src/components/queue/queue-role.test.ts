import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { QueueRoleTotals, roleOffers } from "./queue-role";
import { QueueSearchersPanel } from "./queue-searchers-panel";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/app/queue/actions", () => ({}));
vi.mock("@/components/profile/user-hover-card", () => ({}));
vi.mock("@/components/ui/xp-avatar-ring", () => ({}));
vi.mock("@/components/ui/season-rank-medal", () => ({}));

describe("funções de Quem está findando", () => {
  it("mostra o total de cada função na cor do Meta, sem truncar em duas ofertas", () => {
    const offers = roleOffers([
      { roles: ["safelane", "support"] },
      { roles: ["midlane", "support"] },
      { roles: ["midlane", "support", "support_dedicated"] },
    ]);
    const html = renderToStaticMarkup(createElement(QueueRoleTotals, { offers }));
    const rows = html.match(/<li\b.*?<\/li>/g) ?? [];
    expect(rows).toHaveLength(5);
    const colors = ["#6978dc", "#518998", "#f49d2b", "#ca5c59", "#90c7b6"];
    const counts = [1, 2, 0, 3, 1];
    Object.values(POSITION_ICON).forEach((icon, i) => {
      expect(rows[i]).toContain(`src="${icon}"`);
      expect(rows[i]).toContain(`style="color:${colors[i]}">${counts[i]}</span>`);
    });
  });

  it("preserva seleção, rótulos e trava de edição durante a busca", () => {
    const html = renderToStaticMarkup(createElement(QueueSearchersPanel, {
      bare: true, onToggleRole: vi.fn(), myRoles: ["support_dedicated"], roleEditsDisabled: true,
    }));
    const buttons = html.match(/<button\b.*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(5);
    buttons.forEach((button, index) => {
      expect(button).toContain('disabled=""');
      expect(button).toContain(`aria-pressed="${index === 4}"`);
      expect(button).toContain(Object.values(POSITION_ICON)[index]);
    });
    expect(buttons[4]).toContain("roleSupportDedicated");
  });
});
