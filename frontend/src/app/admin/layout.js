export const metadata = {
  title: { default: "Admin", template: "%s · Masti Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }) {
  // "contents" keeps the page layout untouched; the class only scopes the admin phone styles.
  return <div className="admin-ui contents">{children}</div>;
}
