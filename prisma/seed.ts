import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const services = [
  {
    id: '550e8400-e29b-41d4-a716-446655440003',
    icon: 'water-purifier-icon.svg',
    name: 'R.O Water Purifier',
    price: 236,
    nextService: '3 months',
    createdById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    icon: 'microwave.svg',
    name: 'Microwave',
    price: 236,
    nextService: '3 months',
    createdById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    icon: 'ac.svg',
    name: 'Air Conditioner',
    price: 236,
    nextService: '3 months',
    createdById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440004',
    icon: 'fridge.svg',
    name: 'Double Door Fridge',
    price: 236,
    nextService: '3 months',
    createdById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440005',
    icon: 'washing-machine-icon.svg',
    name: 'Washing Machine',
    price: 236,
    nextService: '3 months',
    createdById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

async function seedService() {
  try {
    for (const service of services) {
      await prisma.service.upsert({
        where: { id: service.id },
        update: {
          icon: service.icon,
          name: service.name,
          price: service.price,
          nextService: service.nextService,
          createdById: service.createdById,
          updatedAt: new Date(),
        },
        create: {
          id: service.id,
          icon: service.icon,
          name: service.name,
          price: service.price,
          nextService: service.nextService,
          createdById: service.createdById,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
    }
    console.log('✅ Services seeded successfully.');
  } catch (error) {
    console.error('❌ Failed to seed services:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedService();
