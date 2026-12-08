import Image from "next/image";
import Link from "next/link";

export function Brand({
  compact = false,
  priority = false,
  className = "",
}: {
  compact?: boolean;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Link
      className={`brand${compact ? " brand-compact" : ""}${className ? ` ${className}` : ""}`}
      href="/"
      aria-label="PhishGuard home"
    >
      <span className="brand-logo-frame">
        <Image
          className="brand-logo"
          src="/assets/logo.svg"
          alt=""
          width={720}
          height={180}
          priority={priority}
        />
      </span>
    </Link>
  );
}
