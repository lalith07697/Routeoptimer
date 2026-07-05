import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const hash = (password: string) => bcrypt.hash(password, 12);

async function main() {
  console.log('🌱 Seeding database...');

  // ── Admin ──────────────────────────────────────────────────────────────────
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@routeoptimizer.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash: await hash(adminPassword),
        role: 'ADMIN',
        admin: { create: { name: 'System Admin', phone: '+91-9999999999' } },
      },
    });
    console.log(`✅ Admin created: ${adminEmail} / ${adminPassword}`);
  }

  // ── Riders ─────────────────────────────────────────────────────────────────
  const riders = [
    { name: 'Arjun Kumar', email: 'arjun@rider.com', phone: '+91-9876543210', vehicle: 'BIKE', vehicleNum: 'KA-01-AB-1234', empId: 'EMP-20260703-0001', age: 28 },
    { name: 'Priya Sharma', email: 'priya@rider.com', phone: '+91-9876543211', vehicle: 'SCOOTER', vehicleNum: 'KA-02-CD-5678', empId: 'EMP-20260703-0002', age: 26 },
    { name: 'Ravi Singh', email: 'ravi@rider.com', phone: '+91-9876543212', vehicle: 'BIKE', vehicleNum: 'KA-03-EF-9012', empId: 'EMP-20260703-0003', age: 30 },
  ];

  for (const r of riders) {
    const existing = await prisma.user.findUnique({ where: { email: r.email } });
    if (!existing) {
      await prisma.user.create({
        data: {
          email: r.email,
          passwordHash: await hash('Rider@12345'),
          role: 'RIDER',
          rider: {
            create: {
              employeeId: r.empId,
              name: r.name,
              age: r.age,
              phone: r.phone,
              vehicleType: r.vehicle,
              vehicleNumber: r.vehicleNum,
              licenseNumber: `DL-${Math.floor(Math.random() * 1000000)}`,
              employmentStatus: 'ACTIVE',
              dateJoined: new Date(),
              isOnline: true,
              currentLat: 12.9716 + (Math.random() - 0.5) * 0.1,
              currentLng: 77.5946 + (Math.random() - 0.5) * 0.1,
              totalDeliveries: Math.floor(Math.random() * 200) + 50,
              rating: 4.2 + Math.random() * 0.7,
            },
          },
        },
      });
      console.log(`✅ Rider created: ${r.email} / Rider@12345`);
    }
  }

  // ── Customers ──────────────────────────────────────────────────────────────
  const customers = [
    { name: 'Anjali Mehta', email: 'anjali@customer.com', phone: '+91-9123456780' },
    { name: 'Vikram Nair', email: 'vikram@customer.com', phone: '+91-9123456781' },
    { name: 'Deepika Rao', email: 'deepika@customer.com', phone: '+91-9123456782' },
  ];

  const customerProfiles: { id: string; name: string }[] = [];

  for (const c of customers) {
    const existing = await prisma.user.findUnique({ where: { email: c.email } });
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          email: c.email,
          passwordHash: await hash('Customer@12345'),
          role: 'CUSTOMER',
          customer: { create: { name: c.name, phone: c.phone } },
        },
        include: { customer: true },
      });
      customerProfiles.push({ id: user.customer!.id, name: c.name });
      console.log(`✅ Customer created: ${c.email} / Customer@12345`);
    } else {
      const cust = await prisma.customer.findUnique({ where: { userId: existing.id } });
      if (cust) customerProfiles.push({ id: cust.id, name: c.name });
    }
  }

  // ── Sample Orders ──────────────────────────────────────────────────────────
  const orderCount = await prisma.order.count();
  if (orderCount === 0 && customerProfiles.length > 0) {
    const bangaloreLocations = [
      { line1: '12 MG Road', city: 'Bangalore', state: 'Karnataka', pincode: '560001', lat: 12.9716, lng: 77.6012 },
      { line1: '45 Koramangala 4th Block', city: 'Bangalore', state: 'Karnataka', pincode: '560034', lat: 12.9352, lng: 77.6245 },
      { line1: '78 Indiranagar 100ft Road', city: 'Bangalore', state: 'Karnataka', pincode: '560038', lat: 12.9784, lng: 77.6408 },
      { line1: '23 Whitefield Main Road', city: 'Bangalore', state: 'Karnataka', pincode: '560066', lat: 12.9698, lng: 77.7499 },
      { line1: '56 HSR Layout Sector 2', city: 'Bangalore', state: 'Karnataka', pincode: '560102', lat: 12.9116, lng: 77.6389 },
    ];

    const statuses = ['PENDING', 'CONFIRMED', 'PACKED', 'RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
    const products = ['Laptop Stand', 'Wireless Earbuds', 'Coffee Maker', 'Yoga Mat', 'Book Set', 'Gaming Mouse'];

    for (let i = 0; i < 12; i++) {
      const customer = customerProfiles[i % customerProfiles.length];
      const location = bangaloreLocations[i % bangaloreLocations.length];
      const status = statuses[i % statuses.length];

      const address = await prisma.address.create({
        data: {
          customerId: customer.id,
          addressLine1: location.line1,
          city: location.city,
          state: location.state,
          pincode: location.pincode,
          lat: location.lat + (Math.random() - 0.5) * 0.01,
          lng: location.lng + (Math.random() - 0.5) * 0.01,
          isGeocoded: true,
        },
      });

      const daysAgo = Math.floor(Math.random() * 7);
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - daysAgo);

      await prisma.order.create({
        data: {
          orderNumber: `ORD-${Date.now()}-${i}`,
          customerId: customer.id,
          addressId: address.id,
          productName: products[i % products.length],
          quantity: Math.floor(Math.random() * 3) + 1,
          weightKg: Math.random() * 5 + 0.5,
          price: Math.floor(Math.random() * 5000) + 500,
          status,
          preferredDate: new Date(),
          preferredSlot: ['MORNING', 'AFTERNOON', 'EVENING'][i % 3],
          ...(status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          createdAt,
        },
      });
    }
    console.log('✅ Sample orders created');
  }

  console.log('\n🎉 Database seeded successfully!');
  console.log('\nDemo Credentials:');
  console.log('─────────────────────────────────────────');
  console.log(`Admin:    ${process.env.ADMIN_EMAIL || 'admin@routeoptimizer.com'} / ${process.env.ADMIN_PASSWORD || 'Admin@123456'}`);
  console.log('Rider:    arjun@rider.com / Rider@12345');
  console.log('Customer: anjali@customer.com / Customer@12345');
  console.log('─────────────────────────────────────────');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
