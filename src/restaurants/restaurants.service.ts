import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';

@Injectable()
export class RestaurantsService {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });

  async listActive() {
    const result = await this.pool.query(
      `SELECT r."id", r."name", r."slug", r."description", r."phone", r."address",
              COUNT(p."id") FILTER (WHERE p."isAvailable" = TRUE)::int AS "availableProducts"
       FROM "Restaurant" r
       LEFT JOIN "Product" p ON p."restaurantId" = r."id"
       WHERE r."status" = 'ACTIVE'
       GROUP BY r."id"
       ORDER BY r."name" ASC`,
    );
    return result.rows;
  }

  async findActiveBySlug(slug: string) {
    const restaurant = await this.pool.query(
      `SELECT "id", "name", "slug", "description", "phone", "address"
       FROM "Restaurant" WHERE "slug" = $1 AND "status" = 'ACTIVE' LIMIT 1`,
      [slug],
    );
    if (!restaurant.rows[0]) throw new NotFoundException('Restaurant not found');
    const categories = await this.pool.query(
      `SELECT c."id", c."name", c."sortOrder",
              COALESCE(json_agg(json_build_object(
                'id', p."id", 'name', p."name", 'description', p."description",
                'priceNgwee', p."priceNgwee", 'imageUrl', p."imageUrl"
              ) ORDER BY p."name") FILTER (WHERE p."id" IS NOT NULL), '[]') AS "products"
       FROM "MenuCategory" c
       LEFT JOIN "Product" p ON p."categoryId" = c."id" AND p."isAvailable" = TRUE
       WHERE c."restaurantId" = $1 AND c."isActive" = TRUE
       GROUP BY c."id"
       ORDER BY c."sortOrder", c."name"`,
      [restaurant.rows[0].id],
    );
    return { ...restaurant.rows[0], categories: categories.rows };
  }

  async apply(dto: CreateRestaurantApplicationDto, userId: number) {
    const existing = await this.pool.query(
      `SELECT "id" FROM "RestaurantApplication"
       WHERE "applicantId" = $1 AND "status" = 'PENDING' LIMIT 1`,
      [userId],
    );
    if (existing.rows[0]) throw new ConflictException('You already have a pending restaurant application');
    const result = await this.pool.query(
      `INSERT INTO "RestaurantApplication"
       ("businessName", "description", "contactPhone", "businessAddress", "applicantId", "status", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, 'PENDING', NOW(), NOW())
       RETURNING "id", "businessName", "description", "contactPhone", "businessAddress", "status", "createdAt"`,
      [dto.businessName.trim(), dto.description?.trim() || null, dto.contactPhone.trim(), dto.businessAddress.trim(), userId],
    );
    return result.rows[0];
  }

  async listApplications() {
    const result = await this.pool.query(
      `SELECT a."id", a."businessName", a."description", a."contactPhone", a."businessAddress",
              a."status", a."reviewNotes", a."createdAt",
              u."id" AS "applicantId", u."name" AS "applicantName", u."email" AS "applicantEmail", u."phone" AS "applicantPhone"
       FROM "RestaurantApplication" a
       JOIN "User" u ON u."id" = a."applicantId"
       ORDER BY CASE WHEN a."status" = 'PENDING' THEN 0 ELSE 1 END, a."createdAt" DESC`,
    );
    return result.rows;
  }

  async reviewApplication(id: number, dto: ReviewApplicationDto) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const found = await client.query(
        `SELECT * FROM "RestaurantApplication" WHERE "id" = $1 FOR UPDATE`,
        [id],
      );
      const application = found.rows[0];
      if (!application) throw new NotFoundException('Restaurant application not found');
      if (application.status !== 'PENDING') throw new ConflictException('This application has already been reviewed');

      await client.query(
        `UPDATE "RestaurantApplication"
         SET "status" = $2, "reviewNotes" = $3, "reviewedAt" = NOW(), "updatedAt" = NOW()
         WHERE "id" = $1`,
        [id, dto.status, dto.reviewNotes?.trim() || null],
      );

      let restaurant: unknown = null;
      if (dto.status === 'APPROVED') {
        const baseSlug = String(application.businessName).toLowerCase()
          .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55) || 'restaurant';
        const slug = `${baseSlug}-${id}`;
        const created = await client.query(
          `INSERT INTO "Restaurant"
           ("name", "slug", "description", "phone", "address", "status", "applicationId", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, NOW(), NOW())
           RETURNING "id", "name", "slug", "status"`,
          [application.businessName, slug, application.description, application.contactPhone, application.businessAddress, id],
        );
        restaurant = created.rows[0];
        await client.query(
          `INSERT INTO "RestaurantMember" ("role", "userId", "restaurantId", "createdAt")
           VALUES ('OWNER', $1, $2, NOW())`,
          [application.applicantId, created.rows[0].id],
        );
      }
      await client.query('COMMIT');
      return { applicationId: id, status: dto.status, reviewNotes: dto.reviewNotes?.trim() || null, restaurant };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
