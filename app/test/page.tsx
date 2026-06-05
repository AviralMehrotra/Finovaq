import { prisma } from "@/lib/prisma";

export default async function TestPage() {
  let categories: any[] = [];
  try {
    categories = await prisma.category.findMany();
  } catch (err) {
    console.error("Test database query error:", err);
  }

  return (
    <div className="p-8">
      <h1 className="text-xl font-bold">Database Test Connection</h1>
      <pre className="mt-4 p-4 bg-slate-100 dark:bg-zinc-800 rounded-lg text-xs">
        {JSON.stringify(categories, null, 2)}
      </pre>
    </div>
  );
}
