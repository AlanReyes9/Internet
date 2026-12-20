import { Suspense } from "react";
import { App } from "@/components/app";

export default function Home() {
  return (
    <Suspense>
      <App />
    </Suspense>
  );
}
