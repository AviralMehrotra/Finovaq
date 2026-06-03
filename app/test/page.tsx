import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const category = await prisma.category.findMany();
  console.log(category);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
