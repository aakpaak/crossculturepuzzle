import "./globals.css";

export const metadata = {
  title: "Cross-Cultural",
  description: "Weekly cross-cultural crossword",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
