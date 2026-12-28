"use client";

import ActionButton from "@/components/ui/ActionButton";
import CategoryFormDialog, {
  type CategoryItem,
} from "@/components/categories/CategoryFormDialog";

type Props = {
  category: CategoryItem & { productCount: number };
};

export default function CategoryActions({ category }: Props) {
  return (
    <div className="flex flex-col items-stretch gap-1">
      <CategoryFormDialog mode="edit" category={category} />
      <ActionButton
        fullWidth
        label="Delete"
        busyLabel="Deleting..."
        url={`/api/categories/${encodeURIComponent(category.id)}`}
        method="DELETE"
        variant="destructive"
        size="xs"
        disabled={category.productCount > 0}
        title={
          category.productCount > 0
            ? "Move or delete this category's products first"
            : undefined
        }
        confirm={{
          title: `Delete ${category.name}`,
          message: `Delete the category ${category.name}? This can't be undone.`,
          confirmLabel: "Yes, delete",
        }}
      />
    </div>
  );
}
