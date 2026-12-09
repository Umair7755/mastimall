"use client";

import { ProductForm } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";

export default function AdminNewProductPage() {
  return (
    <div>
      <PageHeader title="Add product" description="Create a new toy or décor item." />
      {/* key forces a clean form every visit to this route */}
      <ProductForm key="admin-new-product" />
    </div>
  );
}
