import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';
import type { Prisma } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required');
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({ adapter });

const products = [
  {
    name: 'Wireless Headphones',
    slug: 'wireless-headphones',
    description: 'Premium wireless headphones with noise cancellation.',
    unitAmount: 12900,
    currency: 'usd',
  },
  {
    name: 'Mechanical Keyboard',
    slug: 'mechanical-keyboard',
    description: 'Compact mechanical keyboard with tactile switches.',
    unitAmount: 8900,
    currency: 'usd',
  },
  {
    name: 'Wireless Mouse',
    slug: 'wireless-mouse',
    description: 'Ergonomic wireless mouse with precision tracking.',
    unitAmount: 4900,
    currency: 'usd',
  },
  {
    name: 'USB-C Hub',
    slug: 'usb-c-hub',
    description: 'Multiport USB-C hub with HDMI and power delivery.',
    unitAmount: 5900,
    currency: 'usd',
  },
  {
    name: 'Monitor Stand',
    slug: 'monitor-stand',
    description: 'Minimal aluminum stand for desktop monitors.',
    unitAmount: 3900,
    currency: 'usd',
  },
] satisfies Prisma.ProductCreateManyInput[];

async function main(): Promise<void> {
  const result = await prisma.product.createMany({
    data: products,
    skipDuplicates: true,
  });

  const total = await prisma.product.count();

  console.log(`Inserted products: ${result.count}`);
  console.log(`Total products: ${total}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
