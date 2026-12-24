import { PolicyDocument } from "@/components/policy/PolicyDocument";

export const metadata = {
  title: "Privacy Policy",
  description: "How Masti Mall collects, uses, and protects your personal information.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  {
    id: "collect",
    shortTitle: "Information we collect",
    title: "1. Information We Collect",
    blocks: [
      {
        type: "p",
        text: "We may collect the following types of information when you visit our website or interact with our services.",
      },
      { type: "p", text: "**Personal Information**" },
      {
        type: "p",
        text: "When you place or attempt to place an order through our website, we may collect information such as:",
      },
      {
        type: "ul",
        items: [
          "Full name",
          "Billing address",
          "Shipping address",
          "Email address",
          "Phone number",
          "Payment information and relevant transaction details, where applicable",
        ],
      },
      {
        type: "p",
        text: "We may also collect information you voluntarily provide when contacting us through email, WhatsApp, or other official communication channels.",
      },
      { type: "p", text: "**Device & Browsing Information**" },
      {
        type: "p",
        text: "When you visit our website, we may automatically collect certain information about your device, including:",
      },
      {
        type: "ul",
        items: [
          "Web browser type",
          "IP address",
          "Time zone",
          "Cookies installed on your device",
          "Device and browsing information",
        ],
      },
      {
        type: "p",
        text: "We also record how you use our store: the pages you open, the products you view, what you search for, items you add to or remove from your cart, the website or app that brought you to us (for example Instagram, Facebook or Google), and your approximate city based on your internet connection. We use this only to improve our store and to help with orders. This detailed history is deleted automatically after 90 days.",
      },
      { type: "p", text: "**Sign in with Google**" },
      {
        type: "p",
        text: "If you choose to continue with Google, Google shares your name, email address and profile photo with us so we can create or sign in to your account. We never receive your Google password, and we do not get your phone number from Google.",
      },
      { type: "p", text: "**Non-Personal Information**" },
      {
        type: "p",
        text: "We may also collect information about how visitors interact with our website, including:",
      },
      {
        type: "ul",
        items: [
          "Products and web pages viewed.",
          "Websites or search terms that referred visitors to our website.",
          "Browsing activity and interactions with our website.",
          "General website usage information.",
        ],
      },
      {
        type: "p",
        text: "This information helps us understand customer interests and improve the website and shopping experience.",
      },
    ],
  },
  {
    id: "use",
    shortTitle: "How we use it",
    title: "2. How We Use Your Information",
    blocks: [
      {
        type: "p",
        text: "We use the information collected to operate our business and provide a better shopping experience.",
      },
      { type: "p", text: "Your personal information may be used to:" },
      {
        type: "ul",
        items: [
          "Process and fulfill orders.",
          "Arrange product shipping and delivery.",
          "Process payments and maintain transaction records.",
          "Send order confirmations, invoices, and delivery updates.",
          "Respond to customer enquiries and provide support.",
          "Verify customer and order information.",
          "Identify and prevent potential fraud or suspicious transactions.",
          "Improve our website, products, and services.",
          "Share relevant product updates, offers, and promotional information in line with your communication preferences.",
        ],
      },
    ],
  },
  {
    id: "sharing",
    shortTitle: "Sharing",
    title: "3. Sharing Your Information",
    blocks: [
      {
        type: "p",
        text: "We respect your privacy and do not share your personal information unnecessarily.",
      },
      {
        type: "p",
        text: "However, we may share relevant information with trusted third-party service providers when required to operate our business and fulfill customer orders.",
      },
      {
        type: "ul",
        items: [
          "**Payment Service Providers:** To process payments and verify transactions, where applicable.",
          "**Courier & Delivery Companies:** To deliver your orders to the provided shipping address.",
          "**Website & Technology Service Providers:** To support website operations, hosting, and technical services.",
          "**Marketing & Analytics Services:** Where used, to understand website performance and improve our marketing activities.",
        ],
      },
      {
        type: "p",
        text: "We may also disclose personal information when required by applicable laws, regulations, legal proceedings, or lawful requests from relevant authorities, or when necessary to protect our rights and prevent fraudulent activities.",
      },
    ],
  },
  {
    id: "cookies",
    shortTitle: "Cookies",
    title: "4. Cookies & Website Technologies",
    blocks: [
      {
        type: "p",
        text: "Our website may use cookies and similar technologies to improve your browsing experience.",
      },
      {
        type: "p",
        text: "Cookies are small data files stored on your device that help websites recognize visitors and remember certain information.",
      },
      { type: "p", text: "We may use cookies to:" },
      {
        type: "ul",
        items: [
          "Improve website functionality.",
          "Understand visitor activity and browsing behaviour.",
          "Remember certain website preferences.",
          "Improve website performance and user experience.",
        ],
      },
      {
        type: "p",
        text: "You can manage or disable cookies through your browser settings. However, disabling certain cookies may affect some website features or functionality.",
      },
    ],
  },
  {
    id: "protection",
    shortTitle: "Protection",
    title: "5. Protection of Personal Information",
    blocks: [
      {
        type: "p",
        text: "We take reasonable measures to protect the personal information shared with us against unauthorized access, misuse, loss, or disclosure.",
      },
      {
        type: "p",
        text: "However, no method of internet transmission or electronic storage can be guaranteed to be completely secure.",
      },
      {
        type: "p",
        text: "Customers are also encouraged to protect their personal information and avoid sharing sensitive account or payment details through unofficial communication channels.",
      },
    ],
  },
  {
    id: "rights",
    shortTitle: "Your rights",
    title: "6. Your Privacy Rights",
    blocks: [
      {
        type: "p",
        text: "Depending on applicable laws and regulations, you may have the right to:",
      },
      {
        type: "ul",
        items: [
          "Request access to the personal information we hold about you.",
          "Request correction of inaccurate or incomplete information.",
          "Request deletion of your personal information, where applicable.",
          "Withdraw consent for promotional communications.",
          "Raise concerns or complaints regarding the handling of your personal information.",
        ],
      },
      {
        type: "p",
        text: "To submit a privacy-related request, please contact us using the details provided below.",
      },
      {
        type: "p",
        text: "We may need to retain certain information where required for legal, accounting, transaction, or other legitimate business purposes.",
      },
    ],
  },
  {
    id: "retention",
    shortTitle: "Data retention",
    title: "7. Data Retention",
    blocks: [
      {
        type: "p",
        text: "When you place an order through our website, we may retain your order and transaction information for business records, order management, customer support, and applicable legal or accounting requirements.",
      },
      {
        type: "p",
        text: "We will retain personal information for as long as reasonably necessary for the purposes described in this Privacy Policy, unless a longer retention period is required or permitted by applicable law.",
      },
      {
        type: "p",
        text: "You may contact us to request the deletion of your personal information, subject to any applicable legal or business record-keeping requirements.",
      },
    ],
  },
  {
    id: "third-party",
    shortTitle: "Third-party sites",
    title: "8. Third-Party Websites",
    blocks: [
      {
        type: "p",
        text: "Our website may contain links to third-party websites, platforms, or services.",
      },
      {
        type: "p",
        text: "Please note that these websites operate independently and have their own privacy policies and practices.",
      },
      {
        type: "p",
        text: "Masti Mall is not responsible for the privacy practices, content, or security of external websites. We encourage customers to review the privacy policies of third-party websites before sharing their personal information.",
      },
    ],
  },
  {
    id: "changes",
    shortTitle: "Policy changes",
    title: "9. Changes to This Privacy Policy",
    blocks: [
      {
        type: "p",
        text: "We may update or modify this Privacy Policy from time to time to reflect changes in our business practices, website operations, or applicable legal and regulatory requirements.",
      },
      { type: "p", text: "Any updates will be published on this page." },
      {
        type: "p",
        text: "Customers are encouraged to review this Privacy Policy periodically to stay informed about how their personal information is handled.",
      },
    ],
  },
  {
    id: "contact",
    shortTitle: "Contact us",
    title: "10. Contact Us",
    blocks: [
      {
        type: "p",
        text: "If you have any questions about this Privacy Policy, our data-handling practices, or would like to make a privacy-related request or complaint, please contact us through our official support channels:",
      },
      {
        type: "contact",
        business: "Masti Mall",
        website: "www.mastimall.pk",
        email: "contact@mastimall.pk",
        whatsapp: "+92 3234008282",
      },
      {
        type: "p",
        text: "We appreciate your trust in Masti Mall and are committed to respecting your privacy.",
      },
      { type: "p", text: "**Thank you for shopping with Masti Mall!**" },
      { type: "p", text: "Many Moods, One Mall." },
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyDocument
      eyebrow="Privacy"
      title="Privacy Policy"
      summary="At Masti Mall, we value your privacy and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, store, and share your information when you visit www.mastimall.pk, browse our products, place an order, or communicate with us."
      updated="Official store policy · mastimall.pk"
      accent="ink"
      sections={SECTIONS}
      related={[
        { href: "/terms", label: "Terms of Service" },
        { href: "/shipping", label: "Shipping & Delivery" },
        { href: "/returns", label: "Returns & Refunds" },
      ]}
    />
  );
}
