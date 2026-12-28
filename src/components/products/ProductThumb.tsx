import Image from "next/image";
import { Package } from "lucide-react";

type Props = {
  url: string | null;
  name: string;
  size?: number;
};

// the product's image, or a plain placeholder if it doesn't have one
export default function ProductThumb({ url, name, size = 48 }: Props) {
  if (!url) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        <Package size={size / 2} />
      </div>
    );
  }

  return (
    <Image
      src={url}
      alt={name}
      width={size}
      height={size}
      unoptimized
      style={{ width: size, height: size }}
      className="shrink-0 rounded-md object-cover"
    />
  );
}
