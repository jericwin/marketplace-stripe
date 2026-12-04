import type { Metadata } from "next";
import { ListingForm } from "@/components/listing-form";

export const metadata: Metadata = { title: "Create listing" };

export default function CreatePage() {
  return <ListingForm />;
}
