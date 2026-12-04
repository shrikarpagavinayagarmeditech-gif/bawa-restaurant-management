require("dotenv").config();

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    console.log("Checking Prisma Client...");

    const models = [
        "foodItem",
        "category",
        "branch",
        "branchFoodRate"
    ];

    for (const model of models) {
        const available = typeof prisma[model] !== "undefined";
        console.log(`${model}: ${available ? "Available" : "Missing"}`);

        if (!available) {
            throw new Error(`Prisma model delegate missing: ${model}`);
        }
    }

    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;

    console.log("Prisma database connection successful.");
}

main()
    .catch((error) => {
        console.error("Prisma check failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
