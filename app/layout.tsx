import "@/styles/globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import Provider from '@/redux/provider';
import { Setup } from "@/components/utils";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const serifHeading = Source_Serif_4({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "RKIVE — Research Repository",
  description: "RKIVE Web Application that provides students easy access to capstone/thesis papers.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body className={`${geistSans.variable} ${geistMono.variable} ${serifHeading.variable} antialiased`}>
                <Provider>
                    <Setup />
                    <div>{children}</div>
                </Provider>
            </body>
        </html>
    );
}
