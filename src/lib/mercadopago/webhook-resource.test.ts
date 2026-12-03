import { describe, expect, it } from "vitest";
import { verifiedWebhookResourceId } from "./webhook-resource";

describe("identidade do recurso da notificação Mercado Pago", () => {
  it.each(["123456", "preapproval-ficticio-0123"])(
    "conserva o ID assinado quando coincide com o ID informado (%s)",
    (id) => expect(verifiedWebhookResourceId(id, id)).toBe(id)
  );

  it("não seleciona um recurso quando os IDs divergem", () => {
    expect(verifiedWebhookResourceId("recurso-a", "recurso-b")).toBeNull();
  });

  it("exige um ID assinado não vazio", () => {
    expect(verifiedWebhookResourceId("", "")).toBeNull();
  });
});
