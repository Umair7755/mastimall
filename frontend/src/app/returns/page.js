import { PolicyDocument } from "@/components/policy/PolicyDocument";

export const metadata = {
  title: "Return, Refund & Exchange Policy",
  description: "How returns, refunds, and exchanges work at Masti Mall Pakistan.",
  alternates: { canonical: "/returns" },
};

const SECTIONS = [
  {
    id: "reporting",
    shortTitle: "Reporting an issue",
    title: "1. Reporting an Issue",
    blocks: [
      { type: "p", text: "Customers must report any issue within **24 hours of receiving their parcel**." },
      { type: "p", text: "To request a return or exchange, please contact us through our official support channels:" },
      {
        type: "contact",
        email: "contact@mastimall.pk",
        whatsapp: "+92 3234008282",
      },
      { type: "p", text: "Please provide the following information:" },
      {
        type: "ul",
        items: [
          "Order number",
          "Customer name",
          "Description of the issue",
          "Clear pictures and a short video showing the problem",
        ],
      },
      {
        type: "note",
        text: "We strongly recommend recording a parcel-opening video when receiving and opening your order. This helps us verify any damage, missing items, or other issues.",
      },
      {
        type: "p",
        text: "Only requests submitted through our official email or WhatsApp number will be considered by our Return & Exchange Department. Requests sent through social media platforms will not be processed as official return or exchange requests.",
      },
    ],
  },
  {
    id: "eligibility",
    shortTitle: "Eligibility",
    title: "2. Return & Exchange Eligibility",
    blocks: [
      { type: "p", text: "A return or exchange may be approved in the following circumstances:" },
      {
        type: "ul",
        items: [
          "The product arrives damaged.",
          "The product is faulty or defective.",
          "An incorrect product is delivered.",
          "An item or accessory is missing from the order.",
        ],
      },
      {
        type: "p",
        text: "All products are dispatched as new and unused items. Depending on product availability and the nature of the complaint, Masti Mall may offer a replacement, exchange, or refund.",
      },
    ],
  },
  {
    id: "change-of-mind",
    shortTitle: "No change-of-mind",
    title: "3. No Change-of-Mind Returns",
    blocks: [
      { type: "p", text: "Returns and exchanges will **NOT** be accepted simply because a customer:" },
      {
        type: "ul",
        items: [
          "Does not like the product.",
          "Changes their mind after placing an order.",
          "No longer wants the purchased item.",
          "Finds the product different from their personal expectations when it matches the description and specifications provided on our website.",
        ],
      },
    ],
  },
  {
    id: "non-returnable",
    shortTitle: "Non-returnable",
    title: "4. Non-Returnable Products",
    blocks: [
      {
        type: "p",
        text: "Due to their nature and handling requirements, the following products are not eligible for return or exchange:",
      },
      {
        type: "ul",
        items: ["Bubble liquids", "Swimming pools", "Tents", "Helicopters and drones", "Inflatable products"],
      },
      {
        type: "p",
        text: "These products are sensitive to handling and usage, making their condition difficult to verify once opened or used.",
      },
      {
        type: "p",
        text: "This exclusion does not prevent customers from reporting an incorrect, damaged, or defective product under the eligibility conditions outlined in Section 2.",
      },
    ],
  },
  {
    id: "condition",
    shortTitle: "Product condition",
    title: "5. Product Condition & Original Packaging",
    blocks: [
      { type: "p", text: "For an approved return or exchange, the product must be returned in its original condition:" },
      {
        type: "ul",
        items: [
          "Unused and unwashed, where applicable.",
          "With all original tags, accessories, manuals, and components.",
          "With its original packaging in good condition.",
          "Without signs of misuse, additional damage, or excessive wear.",
        ],
      },
      {
        type: "note",
        text: "Please do not put tape, stickers, or shipping labels directly on the manufacturer's product box. Use suitable outer packaging to protect it during return shipping.",
      },
      {
        type: "p",
        text: "Masti Mall reserves the right to reject products returned in inadequate condition and send them back to the customer.",
      },
    ],
  },
  {
    id: "colors",
    shortTitle: "Colors & appearance",
    title: "6. Product Colors & Appearance",
    blocks: [
      {
        type: "p",
        text: "Product colors may vary slightly from website pictures due to screen settings, lighting conditions, or manufacturer variations.",
      },
      { type: "p", text: "Minor color differences are not eligible for return, refund, or exchange." },
      {
        type: "p",
        text: "If you have specifically paid extra for a particular color but receive a different color, you may report it under our return and exchange eligibility conditions.",
      },
    ],
  },
  {
    id: "sale-products",
    shortTitle: "Sale products",
    title: "7. Sale & Discounted Products",
    blocks: [
      {
        type: "p",
        text: "Products purchased under sale offers, clearance deals, promotional campaigns, or discounted prices are generally not eligible for returns or refunds.",
      },
      {
        type: "p",
        text: "This restriction does not apply to products that arrive damaged, defective, or different from the item ordered.",
      },
    ],
  },
  {
    id: "shipping-charges",
    shortTitle: "Return shipping",
    title: "8. Return Shipping & Delivery Charges",
    blocks: [
      { type: "p", text: "The following shipping conditions apply:" },
      {
        type: "ul",
        items: [
          "Masti Mall will cover the applicable return shipping cost if the return is due to an incorrect, damaged, defective, or incomplete order.",
          "For other returns approved as an exception, the customer will be responsible for return shipping costs.",
          "Original delivery charges are non-refundable.",
          "For orders delivered under a free shipping offer, **Rs. 250 will be deducted as a one-way delivery charge** from an approved refund.",
        ],
      },
      {
        type: "p",
        text: "Customers must use a traceable courier service or registered post when returning products.",
      },
    ],
  },
  {
    id: "procedure",
    shortTitle: "Return procedure",
    title: "9. Return Procedure & Address",
    blocks: [
      {
        type: "p",
        text: "Once your return or exchange request is approved, our team will guide you through the return process.",
      },
      { type: "p", text: "The product must be dispatched within **7 days of return approval**." },
      {
        type: "p",
        text: "**Return Address:** Please send your approved return to our return address below:",
      },
      { type: "returnAddress" },
      {
        type: "ul",
        items: [
          "Write your order number and name clearly on the outer package.",
          "Keep the courier receipt and share the tracking number with us on WhatsApp or email after sending the parcel.",
        ],
      },
      {
        type: "note",
        text: "Please do not send any product back without first receiving approval and return instructions from our team.",
      },
    ],
  },
  {
    id: "processing",
    shortTitle: "Refund processing",
    title: "10. Refund & Exchange Processing",
    blocks: [
      {
        type: "p",
        text: "Once we receive the returned product, our team will inspect the item and its packaging.",
      },
      {
        type: "p",
        text: "You will be notified through email or WhatsApp regarding the approval status of your request.",
      },
      {
        type: "p",
        text: "Approved refunds will be processed within **7 working days after receiving and inspecting the returned product**.",
      },
      {
        type: "p",
        text: "Depending on the original payment method and available arrangements, refunds may be issued through:",
      },
      {
        type: "ul",
        items: ["Bank Transfer", "JazzCash", "Easypaisa", "Another payment method approved by Masti Mall"],
      },
      {
        type: "p",
        text: "For orders paid in advance that Masti Mall is unable to fulfil, the refund will also be processed within 7 working days. Customers may be asked to provide verified bank or mobile wallet details where required.",
      },
    ],
  },
  {
    id: "delivered",
    shortTitle: "Delivered orders",
    title: "11. Successfully Delivered Orders",
    blocks: [
      {
        type: "p",
        text: "Masti Mall is not responsible for products that are lost, misplaced, or stolen after an order has been successfully delivered to the customer or the designated recipient.",
      },
      {
        type: "p",
        text: "Please ensure someone is available to receive your parcel at the provided delivery address.",
      },
    ],
  },
  {
    id: "contact",
    shortTitle: "Contact us",
    title: "12. Contact Us",
    blocks: [
      { type: "p", text: "For assistance with returns, refunds, or exchanges, please contact us:" },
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

export default function ReturnsPolicyPage() {
  return (
    <PolicyDocument
      eyebrow="Returns"
      title="Return, Refund & Exchange Policy"
      summary="At Masti Mall, customer satisfaction matters to us. We want you to shop with confidence and enjoy a smooth shopping experience. Please read this policy carefully to understand the conditions and process."
      updated="Official store policy · mastimall.pk"
      accent="rose"
      sections={SECTIONS}
      related={[
        { href: "/shipping", label: "Shipping & Delivery" },
        { href: "/terms", label: "Terms of Service" },
        { href: "/privacy", label: "Privacy Policy" },
      ]}
    />
  );
}
