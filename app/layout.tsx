import "@/styles/globals.css";
import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/source-serif-4";
import Provider from '@/redux/provider';
import { Setup } from "@/components/utils";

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
            <body className="antialiased">
                <Provider>
                    <Setup />
                    <div>{children}</div>
                </Provider>
            </body>
        </html>
    );
}
