import "dotenv/config";
import { prisma } from "./lib/prisma";

async function main() {
  const categories = [
    "Food",
    "Groceries",
    "Travel",
    "Shopping",
    "Bills",
    "Entertainment",
    "Healthcare",
    "Education",
    "Housing",
    "Transportation",
    "Fuel",
    "Utilities",
    "Investments",
    "Insurance",
    "Transfers",
    "Income",
    "Other",
  ];

  const result = await prisma.category.createMany({
    data: categories.map((name) => ({ name })),
    skipDuplicates: true,
  });

  console.log(result);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
