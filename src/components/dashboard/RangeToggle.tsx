import Link from "next/link";

const OPTIONS = [3, 6, 12];

export default function RangeToggle({ current }: { current: number }) {
  return (
    <nav aria-label="Chart range" className="inline-flex overflow-hidden rounded-md border border-border">
      {OPTIONS.map((months) => (
        <Link
          key={months}
          href={`/dashboard?months=${months}`}
          aria-current={months === current ? "true" : undefined}
          className={`px-4 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            months === current
              ? "bg-primary text-primary-foreground"
              : "bg-card hover:bg-primary/10 hover:text-primary"
          }`}
        >
          {months} months
        </Link>
      ))}
    </nav>
  );
}
