"use client";

import { use } from "react";
import { ProductVendors } from "@/components/admin/ProductVendors";

export default function AdminProductVendorsPage({ params }) {
  const { id } = use(params);
  return <ProductVendors key={id} productId={id} />;
}
