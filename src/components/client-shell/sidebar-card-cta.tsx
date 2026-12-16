import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { textLink } from "@/components/v2";

export function CardCta({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(textLink, "flex min-h-11 justify-center border-t border-border-subtle px-3 py-2 hover:bg-bg-elevated")}>
      {label}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}
