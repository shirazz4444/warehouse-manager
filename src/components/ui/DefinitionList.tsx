import type { ReactNode } from "react";

type Props = {
  items: { label: string; value: ReactNode }[];
};

// label/value pairs for detail cards
export default function DefinitionList({ items }: Props) {
  return (
    <dl className="grid gap-2 sm:grid-cols-[10rem_1fr]">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="wrap-break-word">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
