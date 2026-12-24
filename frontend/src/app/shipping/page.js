import { PolicyDocument } from "@/components/policy/PolicyDocument";
import { STORE_ADDRESS } from "@/lib/contact";

export const metadata = {
  title: "Shipping & Delivery Policy",
  description: "Nationwide delivery, timelines, shipping charges, and tracking for Masti Mall Pakistan.",
  alternates: { canonical: "/shipping" },
};

const SECTIONS = [
  {
    id: "nationwide",
    shortTitle: "Nationwide delivery",
    title: "1. Nationwide Delivery",
    blocks: [
      { type: "p", text: "Masti Mall offers nationwide delivery across Pakistan." },
      { type: "p", text: "Our current delivery services include:" },
      {
        type: "ul",
        items: [
          "**Standard Delivery:** Available across Pakistan through our courier partners.",
          "**Lahore Same-Day Delivery:** Available through local bike rider services, such as Bykea, Indrive or Yango, subject to availability. Customers are responsible for booking and paying for the rider service.",
          "**Postex and TCS Overnight Delivery:** Available on request for eligible destinations, subject to service availability. Advance payment and additional delivery charges are required.",
        ],
      },
      { type: "p", text: "**Our Courier Partners:**" },
      { type: "ul", items: ["PostEx", "TCS"] },
      {
        type: "p",
        text: "We currently deliver within Pakistan and do not offer international shipping. We also do not deliver to P.O. Box addresses.",
      },
    ],
  },
  {
    id: "processing",
    shortTitle: "Processing time",
    title: "2. Order Processing Time",
    blocks: [
      {
        type: "p",
        text: "Orders are typically processed and dispatched within **1–2 business days** after placement.",
      },
      {
        type: "ul",
        items: [
          "Orders placed on weekends or public holidays will be processed on the next business day.",
          "Orders are subject to product availability and order confirmation.",
          "Processing may take longer during sales, promotional campaigns, or periods of high order volume.",
        ],
      },
    ],
  },
  {
    id: "timelines",
    shortTitle: "Delivery timelines",
    title: "3. Estimated Delivery Time",
    blocks: [
      { type: "p", text: "Our estimated delivery timelines are:" },
      {
        type: "table",
        headers: ["Destination", "Estimated time"],
        rows: [
          ["Lahore", "1–2 working days"],
          ["Within Punjab", "2–3 working days"],
          ["Outside Punjab", "4–6 working days"],
        ],
      },
      {
        type: "note",
        text: "These are estimated delivery times after dispatch, not guaranteed delivery dates. Actual delivery may vary depending on the destination, courier operations, weather conditions, public holidays, or other unforeseen circumstances.",
      },
      {
        type: "p",
        text: "Same-day and overnight services are separate options and are subject to availability and additional charges.",
      },
    ],
  },
  {
    id: "charges",
    shortTitle: "Shipping charges",
    title: "4. Shipping Charges",
    blocks: [
      { type: "p", text: "Our standard shipping charges are:" },
      {
        type: "ul",
        items: [
          "**Standard Delivery:** Rs. 250",
          "**Free Shipping:** Available on orders of Rs. 5,000 or above.",
        ],
      },
      {
        type: "p",
        text: "Additional charges may apply for special delivery arrangements, including same-day bike rider services and overnight Postex and TCS delivery.",
      },
      {
        type: "p",
        text: "Any applicable shipping charges will be communicated to customers before order confirmation.",
      },
    ],
  },
  {
    id: "tracking",
    shortTitle: "Order tracking",
    title: "5. Order Tracking",
    blocks: [
      {
        type: "p",
        text: "Once your order has been dispatched, we will share the available shipping and tracking details through your registered contact information.",
      },
      {
        type: "p",
        text: "You can use the tracking number provided to follow your parcel through the relevant courier company's tracking service.",
      },
      {
        type: "p",
        text: "Please allow some time for tracking information to become available in the courier system after dispatch.",
      },
    ],
  },
  {
    id: "delays",
    shortTitle: "Delays & lost parcels",
    title: "6. Delivery Delays & Lost Parcels",
    blocks: [
      {
        type: "p",
        text: "Although we work with reliable courier partners, unexpected delivery delays may occur due to:",
      },
      {
        type: "ul",
        items: [
          "Weather conditions.",
          "Public holidays.",
          "Courier operational issues.",
          "Incorrect or incomplete delivery addresses.",
          "Other unforeseen circumstances.",
        ],
      },
      {
        type: "p",
        text: "If your order is delayed or appears to be lost during transit, please contact us so our team can coordinate with the courier company and investigate the issue.",
      },
    ],
  },
  {
    id: "damage",
    shortTitle: "Damaged parcels",
    title: "7. Damaged Parcels & Delivery Issues",
    blocks: [
      {
        type: "p",
        text: "If you receive a parcel with damaged packaging, missing items, or a damaged or defective product, please report the issue within **24 hours of receiving your order**.",
      },
      {
        type: "p",
        text: "We recommend recording a parcel-opening video as proof to help us investigate and resolve the matter.",
      },
      {
        type: "p",
        text: "For eligibility, documentation requirements, and resolution options, please refer to our **Return, Refund & Exchange Policy**.",
      },
      {
        type: "p",
        text: `If a return is approved, the product is sent back to our return address: **${STORE_ADDRESS}**.`,
      },
    ],
  },
  {
    id: "address-change",
    shortTitle: "Address changes",
    title: "8. Change of Shipping Address",
    blocks: [
      {
        type: "p",
        text: "If you need to change your delivery address after placing an order, please contact us as soon as possible.",
      },
      {
        type: "p",
        text: "We will try our best to update your address before the order is processed and dispatched.",
      },
      {
        type: "p",
        text: "Once an order has been handed over to the courier company, address changes may not be possible or may require additional arrangements and charges.",
      },
      {
        type: "p",
        text: "Please ensure that your complete and accurate delivery address and contact number are provided when placing your order.",
      },
    ],
  },
  {
    id: "contact",
    shortTitle: "Contact us",
    title: "9. Contact Us",
    blocks: [
      {
        type: "p",
        text: "For any questions or assistance regarding shipping, delivery, or order tracking, please contact us:",
      },
      {
        type: "contact",
        email: "contact@mastimall.pk",
        whatsapp: "+92 3234008282",
        website: "www.mastimall.pk",
      },
      { type: "p", text: "Our team will be happy to assist you." },
      { type: "p", text: "**Thank you for shopping with Masti Mall!**" },
      { type: "p", text: "Many Moods, One Mall." },
    ],
  },
];

export default function ShippingPolicyPage() {
  return (
    <PolicyDocument
      eyebrow="Shipping"
      title="Shipping & Delivery Policy"
      summary="At Masti Mall, we aim to make your shopping experience convenient and hassle-free. We deliver products across Pakistan and work with reliable courier partners to ensure your orders reach you safely."
      updated="Official store policy · mastimall.pk"
      accent="teal"
      sections={SECTIONS}
      related={[
        { href: "/returns", label: "Returns & Refunds" },
        { href: "/terms", label: "Terms of Service" },
        { href: "/privacy", label: "Privacy Policy" },
      ]}
    />
  );
}
