import type {Metadata} from "next";import "./globals.css";import {Providers} from "@/components/providers";
export const metadata:Metadata={title:"ChimChimSkid — Discover. Create. Share.",description:"A community library for Roblox script projects, tools and learning resources.",applicationName:"ChimChimSkid",openGraph:{title:"ChimChimSkid",description:"Discover. Execute. Create.",type:"website"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Providers>{children}</Providers></body></html>}
