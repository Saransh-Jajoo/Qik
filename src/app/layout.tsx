import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { APP_NAME, APP_URL } from "@/shared/constants";

const geistSans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans"
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono"
});

export const metadata: Metadata = {
  title: `${APP_NAME} — Share fast. Leave nothing behind.`,
  description:
    "Send encrypted files and clipboard text directly to someone. No accounts. No permanent links. No unnecessary traces.",
  metadataBase: new URL(APP_URL),
  openGraph: {
    title: `${APP_NAME} — Share fast. Leave nothing behind.`,
    description:
      "Browser-encrypted temporary file and clipboard sharing. ECDH P-256, HKDF-SHA256, and AES-256-GCM.",
    url: APP_URL,
    siteName: APP_NAME,
    type: "website"
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" }
    ],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#101114" },
    { media: "(prefers-color-scheme: light)", color: "#F7F8FA" }
  ]
};

const themeInitScript = `
(function() {
  try {
    var keys = ['qikk-theme', 'quikk-theme', 'qik-theme', 'filesn4p-theme'];
    var saved = null;
    for (var i = 0; i < keys.length; i++) {
      var val = localStorage.getItem(keys[i]);
      if (val === 'light' || val === 'dark') { saved = val; break; }
    }
    var theme = saved || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
