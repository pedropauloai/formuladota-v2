import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/supabase/server", () => ({}));
vi.mock("@/components/client-shell/shell", () => ({}));
vi.mock("@/components/v2", () => ({}));
vi.mock("@/lib/analise/pagina-server", () => ({}));
vi.mock("@/lib/analise/relatorio-server", () => ({}));
vi.mock("@/lib/analise/study-server", () => ({}));
vi.mock("@/lib/analise/live-server", () => ({}));
vi.mock("@/components/minhas-partidas/explicacao", () => ({}));
vi.mock("@/components/analytics/visit-beacon", () => ({}));
vi.mock("@/components/minhas-partidas/relatorio-view", () => ({}));
vi.mock("@/components/minhas-partidas/live-estado", () => ({}));
vi.mock("@/components/minhas-partidas/comum", () => ({}));

import { generateMetadata as metadadosPrivados } from "./page";
import { generateMetadata as metadadosDemonstracao } from "../page";

describe("indexação do relatório", () => {
  it("pede para não indexar relatórios individuais por ID", async () => {
    expect((await metadadosPrivados()).robots).toEqual({ index: false, follow: true });
  });

  it("mantém a demonstração pública canônica e sem noindex", async () => {
    const metadata = await metadadosDemonstracao();
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe("/minhas-partidas");
  });
});
