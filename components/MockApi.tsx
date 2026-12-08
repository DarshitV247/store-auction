"use client";

import { installMockApi } from "@/lib/mock/api";

// Installed as this module loads, before any page component's effects make a request.
installMockApi();

export function MockApi() {
  return null;
}
