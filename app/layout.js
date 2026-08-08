import "./globals.css";

export const metadata = {
  title: "Private Ludo — Friends Only",
  description: "A private, real-time, cross-device Ludo game for one group of friends.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
