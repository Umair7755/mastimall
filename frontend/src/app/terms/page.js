import { PolicyDocument } from "@/components/policy/PolicyDocument";
import { STORE_ADDRESS } from "@/lib/contact";

export const metadata = {
  title: "Terms of Service",
  description: "Terms of Service for shopping at Masti Mall Pakistan.",
  alternates: { canonical: "/terms" },
};

const SECTIONS = [
  {
    id: "acceptance",
    shortTitle: "Acceptance",
    title: "1. Acceptance of Terms",
    blocks: [
      {
        type: "p",
        text: "By accessing or using our website, you agree to comply with these Terms of Service and all applicable laws and regulations.",
      },
      {
        type: "p",
        text: "These terms apply to all website visitors and customers, including individuals who browse our store, create an account, or purchase products.",
      },
      {
        type: "p",
        text: "If you do not agree with these Terms, please discontinue using our website and services.",
      },
    ],
  },
  {
    id: "usage",
    shortTitle: "Website usage",
    title: "2. Website Usage & Customer Responsibilities",
    blocks: [
      { type: "p", text: "By using Masti Mall, you agree:" },
      {
        type: "ul",
        items: [
          "To provide accurate and complete information when placing an order.",
          "Not to use our website for any illegal, unauthorized, or fraudulent activities.",
          "Not to attempt to damage, disrupt, or interfere with our website or its services.",
          "Not to upload or transmit viruses, malicious software, or harmful code.",
          "Not to misuse our website, content, or services for commercial purposes without our written permission.",
        ],
      },
      {
        type: "p",
        text: "Customers must have the legal capacity to enter into a purchase agreement. Anyone below the applicable age of majority must use the website with the consent and supervision of a parent or legal guardian.",
      },
      {
        type: "p",
        text: "We reserve the right to restrict access to our website or services if these terms are violated.",
      },
    ],
  },
  {
    id: "conditions",
    shortTitle: "General conditions",
    title: "3. General Conditions",
    blocks: [
      {
        type: "p",
        text: "We reserve the right to refuse or cancel an order where necessary, including situations involving product unavailability, incorrect pricing, incomplete customer information, or suspected fraudulent activity.",
      },
      {
        type: "p",
        text: "You may not reproduce, duplicate, copy, sell, resell, or exploit any part of our website or services without our prior written permission.",
      },
      {
        type: "p",
        text: "We may introduce new features, services, or tools to our website from time to time. Any such additions will also be subject to these Terms of Service.",
      },
    ],
  },
  {
    id: "products",
    shortTitle: "Products",
    title: "4. Product Information & Availability",
    blocks: [
      {
        type: "p",
        text: "At Masti Mall, we make reasonable efforts to display accurate product descriptions, images, colors, specifications, and other relevant details.",
      },
      { type: "p", text: "However, please note:" },
      {
        type: "ul",
        items: [
          "Actual product colors may vary slightly due to screen settings, lighting, or manufacturer variations.",
          "Product images are intended to represent the items as accurately as possible.",
          "Product specifications and availability may change.",
          "Some products may have limited stock or may become unavailable without prior notice.",
        ],
      },
      {
        type: "p",
        text: "We reserve the right to update product descriptions, modify product listings, limit quantities, or discontinue products at our discretion.",
      },
      {
        type: "p",
        text: "If you have any questions about a product before placing an order, please contact our support team.",
      },
    ],
  },
  {
    id: "pricing",
    shortTitle: "Pricing",
    title: "5. Pricing & Promotions",
    blocks: [
      {
        type: "p",
        text: "All product prices are displayed on our website in Pakistani Rupees (PKR), unless otherwise stated.",
      },
      { type: "p", text: "Please note:" },
      {
        type: "ul",
        items: [
          "Product prices are subject to change without prior notice.",
          "Promotional offers, discounts, and special deals may be available for limited periods.",
          "We reserve the right to modify or discontinue promotional offers at any time.",
          "Product availability and promotional prices are subject to applicable stock and offer conditions.",
        ],
      },
      {
        type: "p",
        text: "The price applicable to your order will be the price confirmed at the time of order processing.",
      },
    ],
  },
  {
    id: "orders",
    shortTitle: "Orders",
    title: "6. Orders & Order Confirmation",
    blocks: [
      {
        type: "p",
        text: "When you place an order on Masti Mall, you are submitting a request to purchase the selected products under these Terms of Service.",
      },
      { type: "p", text: "All orders are subject to:" },
      {
        type: "ul",
        items: [
          "Product availability.",
          "Verification of customer information.",
          "Confirmation of the order details and applicable price.",
        ],
      },
      {
        type: "p",
        text: "We reserve the right to decline or cancel an order if a product is unavailable, incorrect information has been provided, a pricing error occurs, or an order appears fraudulent.",
      },
      {
        type: "p",
        text: "If an order cannot be fulfilled after an advance payment has been received, the applicable refund will be handled according to our Return, Refund & Exchange Policy.",
      },
      {
        type: "p",
        text: "Customers are responsible for reviewing their order details, delivery address, and contact information before submitting an order.",
      },
    ],
  },
  {
    id: "payment",
    shortTitle: "Payment",
    title: "7. Payment & Billing Information",
    blocks: [
      {
        type: "p",
        text: "Customers must provide accurate, current, and complete information when placing an order or making a payment.",
      },
      {
        type: "p",
        text: "Available payment methods and applicable payment instructions will be communicated during the ordering or checkout process.",
      },
      {
        type: "p",
        text: "We reserve the right to verify order and payment information before processing an order.",
      },
      {
        type: "p",
        text: "Any applicable payment, refund, or advance-payment arrangements will be handled according to the information provided at the time of purchase and our relevant store policies.",
      },
    ],
  },
  {
    id: "shipping",
    shortTitle: "Shipping",
    title: "8. Shipping & Delivery",
    blocks: [
      {
        type: "p",
        text: "Masti Mall aims to deliver orders safely and within the estimated delivery timeframes communicated to customers.",
      },
      {
        type: "p",
        text: "However, delivery dates are estimates and are not guaranteed. Delays may occur due to courier operations, weather conditions, public holidays, or other circumstances beyond our reasonable control.",
      },
      {
        type: "p",
        text: "Customers are responsible for providing a complete and accurate delivery address and a reachable contact number.",
      },
      {
        type: "p",
        text: "For detailed information regarding delivery areas, shipping charges, order processing, tracking, and estimated delivery times, please refer to our **Shipping & Delivery Policy**.",
      },
    ],
  },
  {
    id: "returns",
    shortTitle: "Returns",
    title: "9. Returns, Refunds & Exchanges",
    blocks: [
      {
        type: "p",
        text: "Customer satisfaction is important to us. We have established a separate Return, Refund & Exchange Policy explaining the conditions under which products may qualify for a return, replacement, exchange, or refund.",
      },
      { type: "p", text: "Customers must review that policy before making a purchase." },
      {
        type: "p",
        text: "For any eligible return or exchange request, the reporting deadlines, product conditions, exclusions, shipping arrangements, and refund procedures outlined in our **Return, Refund & Exchange Policy** will apply.",
      },
      {
        type: "p",
        text: `Approved returns must be sent to our return address: **${STORE_ADDRESS}**. Please do not send any product back before our team has approved the return.`,
      },
    ],
  },
  {
    id: "ip",
    shortTitle: "Intellectual property",
    title: "10. Intellectual Property",
    blocks: [
      { type: "p", text: "All content available on the Masti Mall website, including but not limited to:" },
      {
        type: "ul",
        items: [
          "Text and written content.",
          "Logos and brand elements.",
          "Product images and graphics.",
          "Website designs and layouts.",
          "Videos and other digital materials.",
        ],
      },
      {
        type: "p",
        text: "is owned by Masti Mall or its respective content suppliers and is protected by applicable intellectual property and copyright laws.",
      },
      {
        type: "p",
        text: "No website content may be copied, reproduced, distributed, modified, or used for commercial purposes without prior written permission from the relevant owner.",
      },
    ],
  },
  {
    id: "third-party",
    shortTitle: "Third-party links",
    title: "11. Third-Party Services & External Links",
    blocks: [
      {
        type: "p",
        text: "Our website or services may include links to third-party websites, platforms, or services.",
      },
      {
        type: "p",
        text: "These external websites and services are operated independently and may have their own terms, conditions, and privacy policies.",
      },
      {
        type: "p",
        text: "Masti Mall is not responsible for the content, availability, or policies of third-party websites that we do not operate.",
      },
      {
        type: "p",
        text: "Customers should review the applicable terms and policies before using external services.",
      },
    ],
  },
  {
    id: "liability",
    shortTitle: "Liability",
    title: "12. Limitation of Liability",
    blocks: [
      {
        type: "p",
        text: "Masti Mall makes reasonable efforts to maintain a reliable website and provide a smooth shopping experience.",
      },
      {
        type: "p",
        text: "However, to the extent permitted by applicable law, Masti Mall shall not be responsible for indirect, incidental, special, or consequential losses arising from:",
      },
      {
        type: "ul",
        items: [
          "The temporary unavailability or interruption of our website.",
          "Technical errors or disruptions beyond our reasonable control.",
          "Unauthorized access to website systems by third parties.",
          "Delays caused by external service providers or courier companies.",
        ],
      },
      {
        type: "p",
        text: "Nothing in these Terms is intended to exclude or restrict any customer rights or legal responsibilities that cannot lawfully be excluded under applicable Pakistani law.",
      },
    ],
  },
  {
    id: "changes",
    shortTitle: "Changes",
    title: "13. Changes to These Terms",
    blocks: [
      {
        type: "p",
        text: "Masti Mall reserves the right to update, modify, or replace any part of these Terms of Service when necessary.",
      },
      {
        type: "p",
        text: "Any changes will be published on this page. Customers are encouraged to review this page periodically to remain informed about the latest terms.",
      },
      {
        type: "p",
        text: "Your continued use of our website after updated terms have been published constitutes acceptance of the revised Terms, to the extent permitted by applicable law.",
      },
    ],
  },
  {
    id: "law",
    shortTitle: "Governing law",
    title: "14. Governing Law",
    blocks: [
      {
        type: "p",
        text: "These Terms of Service shall be governed by and interpreted in accordance with the applicable laws of Pakistan.",
      },
      {
        type: "p",
        text: "Any disputes arising from the use of our website or services shall be handled in accordance with applicable Pakistani laws.",
      },
    ],
  },
  {
    id: "contact",
    shortTitle: "Contact us",
    title: "15. Contact Us",
    blocks: [
      {
        type: "p",
        text: "If you have any questions, concerns, or require clarification regarding these Terms of Service, please contact us through our official support channels:",
      },
      {
        type: "contact",
        business: "Masti Mall",
        website: "www.mastimall.pk",
        email: "contact@mastimall.pk",
        whatsapp: "+92 3234008282",
      },
      { type: "p", text: "We appreciate your trust and are always happy to assist you." },
      { type: "p", text: "**Thank you for choosing Masti Mall!**" },
      { type: "p", text: "Many Moods, One Mall." },
    ],
  },
];

export default function TermsPage() {
  return (
    <PolicyDocument
      eyebrow="Legal"
      title="Terms of Service"
      summary="Welcome to Masti Mall! These Terms of Service govern your access to and use of our website, www.mastimall.pk, and the purchase of products available through our store. By visiting our website, browsing our products, or placing an order, you agree to the terms and conditions outlined below."
      updated="Official store policy · mastimall.pk"
      accent="brand"
      sections={SECTIONS}
      related={[
        { href: "/shipping", label: "Shipping & Delivery" },
        { href: "/returns", label: "Returns & Refunds" },
        { href: "/privacy", label: "Privacy Policy" },
      ]}
    />
  );
}
