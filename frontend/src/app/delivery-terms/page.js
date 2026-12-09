import { redirect } from "next/navigation";

export const metadata = {
  title: "Shipping & Delivery Policy",
  description: "Nationwide delivery, timelines, shipping charges, and tracking for Masti Mall Pakistan.",
};

/** Old URL kept for bookmarks and footer links — redirects to the new policy page. */
export default function DeliveryTermsRedirectPage() {
  redirect("/shipping");
}
