import type { Metadata } from "next";
import { Demo2Landing } from "@/components/demo2/Demo2Landing";
import "./demo2.css";

export const metadata: Metadata = {
  title: "SelectWise academy preview 2",
  description:
    "Second preview of SelectWise Academy: the week stage, Hiro interviews, and coach sessions. Hiro and coaching are open today.",
  robots: { index: false, follow: false },
};

export default function Demo2Page() {
  return <Demo2Landing />;
}
