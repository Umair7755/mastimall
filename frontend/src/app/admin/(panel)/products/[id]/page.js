"use client";

import Link from "next/link";
import { use } from "react";
import { Users } from "@/components/icons";
import { ProductForm } from "@/components/admin/ProductForm";
import { ProductReviewsManager } from "@/components/admin/ProductReviewsManager";
import { PageHeader } from "@/components/admin/ui";

export default function AdminEditProductPage({ params }) {
  const { id } = use(params);
  return (
    <div>
      <PageHeader
        title="Edit product"
        description="Update stock, price, status, details, and manage ratings & reviews."
        actions={
          <Link
            href={`/admin/products/${id}/vendors`}
            className="inline-flex h-11 items-center lg:h-10 gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users size={16} aria-hidden="true" />
            Vendors
          </Link>
        }
      />
      <ProductForm productId={id} />
      <ProductReviewsManager productId={id} />
    </div>
  );
}
