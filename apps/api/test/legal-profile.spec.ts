import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { PrismaPg } from '@prisma/adapter-pg';
import prismaClientPkg from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';

const PrismaClient = prismaClientPkg.PrismaClient;

const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/marketcentral_test';

process.env.MEDIA_LOCAL_DIR = '.var/media-test';

const unique = Date.now().toString(36);
const PASSWORD = 'ClaveSegura1';
const OWNER_EMAIL = `e11-owner-${unique}@marketcentral.test`;
const PLAIN_EMAIL = `e11-plain-${unique}@marketcentral.test`;
const ADMIN_EMAIL = `e11-admin-${unique}@marketcentral.test`;

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

async function databaseAvailable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const databaseIsAvailable = await databaseAvailable();
const describeIntegration = databaseIsAvailable ? describe : describe.skip;

const LEGAL = {
  sellerType: 'NATURAL' as const,
  sellerFormality: 'UNFORMALIZED' as const,
  legalName: 'María Fernanda Gómez',
  legalIdType: 'CC' as const,
  legalIdNumber: '1020304050',
  notificationAddress: 'Calle 70 # 45-12, local 3, Medellín',
  notificationPhone: '3001234567',
};

describeIntegration('Perfil legal del vendedor (art. 53, Ley 1480)', () => {
  let app: INestApplication;
  let ownerAgent: ReturnType<typeof request.agent>;
  let plainAgent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;
  let verticalId = '';
  let businessId = '';
  let plainBusinessId = '';

  const server = () => app.getHttpServer();

  beforeAll(async () => {
    await prisma.plan.upsert({
      where: { code: 'FREE' },
      update: { isActive: true },
      create: {
        code: 'FREE',
        name: 'Free',
        priceCop: 0,
        maxListings: 10,
        maxCategories: 0,
        featuredSlots: 3,
        trialMonths: 2,
        currency: 'COP',
        isActive: true,
      },
    });

    const vertical = await prisma.vertical.findFirst({
      where: { isActive: true },
      select: { id: true },
    });
    verticalId = vertical?.id ?? '';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    ownerAgent = request.agent(server());
    plainAgent = request.agent(server());
    adminAgent = request.agent(server());

    for (const [agent, email, name] of [
      [ownerAgent, OWNER_EMAIL, 'Dueña'],
      [plainAgent, PLAIN_EMAIL, 'Sin datos'],
      [adminAgent, ADMIN_EMAIL, 'Admin'],
    ] as const) {
      await agent
        .post('/auth/register')
        .send({ email, password: PASSWORD, name })
        .expect(201)
        .catch(() => undefined);
      await agent.post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    }

    await prisma.user.update({ where: { email: ADMIN_EMAIL }, data: { role: 'SUPER_ADMIN' } });
    // El rol viaja en la sesión: se vuelve a entrar después del cambio.
    await adminAgent.post('/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD }).expect(200);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: { email: { in: [OWNER_EMAIL, PLAIN_EMAIL, ADMIN_EMAIL] } },
      select: { id: true },
    });
    const ids = users.map((user) => user.id);
    await prisma.business.deleteMany({ where: { ownerUserId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
    await prisma.$disconnect();
  });

  it('registra el negocio con identificación y aceptaciones', async () => {
    const response = await ownerAgent
      .post('/businesses')
      .send({
        verticalId,
        name: 'Prendería Legal E11',
        city: 'MEDELLIN',
        addressLine: 'Calle 70 # 45-12, local 3',
        whatsapp: '3001234567',
        legal: LEGAL,
        acceptTerms: true,
      })
      .expect(201);

    businessId = response.body.business.id;
    expect(response.body.business.legal.legalIdType).toBe('CC');
    expect(response.body.business.legal.legalIdNumber).toBe('1020304050');
    expect(response.body.business.legal.legalReviewStatus).toBe('PENDING');

    const acceptances = await prisma.contractAcceptance.count({ where: { businessId } });
    expect(acceptances).toBe(3);
  });

  it('rechaza el alta con datos legales si no se aceptan los documentos', async () => {
    await ownerAgent
      .post('/businesses')
      .send({
        verticalId,
        name: 'Otro negocio',
        city: 'MEDELLIN',
        addressLine: 'Carrera 50 # 20-10',
        whatsapp: '3009998877',
        legal: LEGAL,
      })
      .expect(400)
      .expect((response) => expect(response.body.error).toBe('TERMS_NOT_ACCEPTED'));
  });

  it('rechaza un documento con formato inválido', async () => {
    await plainAgent
      .post('/businesses')
      .send({
        verticalId,
        name: 'Negocio inválido',
        city: 'BELLO',
        addressLine: 'Calle 10 # 20-30',
        whatsapp: '3007776655',
        legal: { ...LEGAL, legalIdNumber: 'ABCDE' },
        acceptTerms: true,
      })
      .expect(400)
      .expect((response) => expect(response.body.error).toBe('INVALID_LEGAL_ID'));
  });

  it('un negocio sin datos legales sigue creándose (compatibilidad)', async () => {
    const response = await plainAgent
      .post('/businesses')
      .send({
        verticalId,
        name: 'Negocio Sin Datos E11',
        city: 'ITAGUI',
        addressLine: 'Calle 80 # 30-40',
        whatsapp: '3005554433',
      })
      .expect(201);

    plainBusinessId = response.body.business.id;
    expect(response.body.business.legal.legalIdType).toBeNull();
  });

  it('completa el perfil legal con PATCH /businesses/me/legal', async () => {
    const response = await plainAgent
      .patch('/businesses/me/legal')
      .send({ ...LEGAL, notificationAddress: 'Carrera 43 # 10-20, Envigado' })
      .expect(200);

    expect(response.body.business.legal.notificationAddress).toContain('Envigado');
  });

  it('el admin consulta la ficha completa y registra la revisión', async () => {
    const detail = await adminAgent.get(`/admin/businesses/${businessId}`).expect(200);
    expect(detail.body.legal.legalName).toBe(LEGAL.legalName);

    const reviewed = await adminAgent
      .patch(`/admin/businesses/${businessId}/legal-review`)
      .send({ status: 'REVIEWED', note: 'Cédula verificada' })
      .expect(200);

    expect(reviewed.body.legal.legalReviewStatus).toBe('REVIEWED');
    expect(reviewed.body.legal.legalReviewNote).toBe('Cédula verificada');
  });

  it('no permite reactivar un negocio sin identificación legal', async () => {
    // Una prueba anterior completó el perfil legal de este negocio: se limpia
    // para reproducir el caso de reactivación sin identificación legal.
    await prisma.business.update({
      where: { id: plainBusinessId },
      data: {
        sellerType: null,
        sellerFormality: null,
        legalName: null,
        legalIdType: null,
        legalIdNumber: null,
        notificationAddress: null,
        notificationPhone: null,
      },
    });

    await adminAgent
      .patch(`/admin/businesses/${plainBusinessId}/status`)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    await adminAgent
      .patch(`/admin/businesses/${plainBusinessId}/status`)
      .send({ status: 'APPROVED' })
      .expect(409)
      .expect((response) => expect(response.body.error).toBe('LEGAL_PROFILE_INCOMPLETE'));

    await adminAgent
      .patch(`/admin/businesses/${businessId}/status`)
      .send({ status: 'SUSPENDED' })
      .expect(200);
    await adminAgent
      .patch(`/admin/businesses/${businessId}/status`)
      .send({ status: 'APPROVED' })
      .expect(200);
  });
});
