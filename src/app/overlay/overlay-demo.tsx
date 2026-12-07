import { Panel } from "@/components/v2";
import styles from "./overlay.module.css";

export function OverlayDemo({ title }: { title: string }) {
  return (
    <Panel as="section" aria-label={title} className="overflow-hidden">
      <iframe
        title={title}
        className={styles.demoFrame}
        src="/overlay/preview.html"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
      />
    </Panel>
  );
}
