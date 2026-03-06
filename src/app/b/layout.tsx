import { getBoards } from "@/app/actions-get";
import { Sidebar } from "@/components/layout/Sidebar";

export default async function BoardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const boards = await getBoards();

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar boards={boards} />
      <div className="flex-1 flex flex-col min-w-0">
        {children}
      </div>
    </div>
  );
}
