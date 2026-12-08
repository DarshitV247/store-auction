import { DEPARTMENTS } from "@/components/public/Department/departments";

import DepartmentPage from "./CollectionPage";

// The static site builds one page per department; the page itself is the real app's, unchanged
// (CollectionPage.tsx), which reads the slug from the URL.
export const dynamicParams = false;

export function generateStaticParams() {
  return DEPARTMENTS.map((d) => ({ slug: d.slug }));
}

export default function Page() {
  return <DepartmentPage />;
}
