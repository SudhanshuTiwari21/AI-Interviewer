import type { Metadata } from "next";
import { Demo1Landing } from "@/components/demo1/Demo1Landing";
import "./demo1.css";

export const metadata: Metadata = {
  title: "SelectWise academy preview",
  description:
    "Preview of the SelectWise academy: lessons, quizzes, Hiro interviews, and coach sessions. Hiro and coaching are open today.",
  robots: { index: false, follow: false },
};

export default function Demo1Page() {
  return <Demo1Landing />;
}
