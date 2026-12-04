import { MobileCategoryBar, Sidebar } from "@/components/category-nav";

export default function BrowseLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <MobileCategoryBar />
        <main className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
