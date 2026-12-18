import { describe, expect, it, vi } from "vitest";
import { listenForUiRollover } from "./ui-rollover";

describe("rollover de UI", () => {
  it("toca só quando o mouse entra em um controle habilitado e marcado", () => {
    class TestElement {
      constructor(private readonly result: TestElement | null = null) {}
      blocked = false;
      closest(selector: string) {
        return selector === "[data-ui-rollover]" ? this.result : this.blocked ? this : null;
      }
      contains(element: TestElement) {
        return element === this || element.result === this;
      }
    }
    vi.stubGlobal("Element", TestElement);
    vi.stubGlobal("Node", TestElement);
    const root = new EventTarget();
    const play = vi.fn();
    const detach = listenForUiRollover(root as unknown as Document, play);
    const control = new TestElement();
    const icon = new TestElement(control);
    try {
      // A fixture usa target sobrescrito para representar eventos delegados no documento.
      const over = (target: TestElement, props: Record<string, unknown> = {}) => {
        const event = Object.assign(new Event("pointerover"), { pointerType: "mouse", buttons: 0, ...props });
        Object.defineProperty(event, "target", { value: target });
        root.dispatchEvent(event);
      };
      over(icon, { pointerType: "touch" });
      over(icon, { pointerType: "pen" });
      over(icon, { buttons: 1 });
      over(icon, { relatedTarget: new TestElement(control) });
      over(new TestElement());
      control.blocked = true;
      over(icon);
      expect(play).not.toHaveBeenCalled();
      control.blocked = false;
      over(icon, { relatedTarget: new TestElement() });
      expect(play).toHaveBeenCalledTimes(1);
      detach();
      over(icon);
      expect(play).toHaveBeenCalledTimes(1);
    } finally {
      detach();
      vi.unstubAllGlobals();
    }
  });
});
