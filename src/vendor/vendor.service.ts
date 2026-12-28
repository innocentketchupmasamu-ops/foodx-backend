import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateProductDto } from './dto/create-product.dto';

@Injectable()
export class VendorService {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });

  private async restaurantFor(userId: number) {
    const result = await this.pool.query(
      `SELECT r."id", r."name", r."slug", r."description", r."phone", r."address", r."status",
              m."role" AS "memberRole"
       FROM "RestaurantMember" m
       JOIN "Restaurant" r ON r."id" = m."restaurantId"
       WHERE m."userId" = $1 AND m."role" IN ('OWNER', 'MANAGER')
       ORDER BY r."createdAt" DESC LIMIT 1`,
      [userId],
    );
    if (!result.rows[0]) throw new ForbiddenException('An approved restaurant owner or manager account is required');
    return result.rows[0];
  }

  async dashboard(userId: number) {
    const restaurant = await this.restaurantFor(userId);
    const [categories, products] = await Promise.all([
      this.pool.query(
        `SELECT c."id", c."name", c."sortOrder", c."isActive",
                COUNT(p."id")::int AS "productCount"
         FROM "MenuCategory" c LEFT JOIN "Product" p ON p."categoryId" = c."id"
         WHERE c."restaurantId" = $1 GROUP BY c."id" ORDER BY c."sortOrder", c."name"`,
        [restaurant.id],
      ),
      this.pool.query(
        `SELECT p."id", p."name", p."description", p."priceNgwee", p."imageUrl",
                p."isAvailable", p."categoryId", c."name" AS "categoryName"
         FROM "Product" p JOIN "MenuCategory" c ON c."id" = p."categoryId"
         WHERE p."restaurantId" = $1 ORDER BY c."sortOrder", p."name"`,
        [restaurant.id],
      ),
    ]);
    return { restaurant, categories: categories.rows, products: products.rows };
  }

  async updateRestaurant(userId: number, dto: UpdateRestaurantDto) {
    const restaurant = await this.restaurantFor(userId);
    const result = await this.pool.query(
      `UPDATE "Restaurant"
       SET "name" = COALESCE($2, "name"),
           "description" = CASE WHEN $3::boolean THEN $4 ELSE "description" END,
           "phone" = COALESCE($5, "phone"),
           "address" = COALESCE($6, "address"),
           "updatedAt" = NOW()
       WHERE "id" = $1
       RETURNING "id", "name", "slug", "description", "phone", "address", "status"`,
      [restaurant.id, dto.name?.trim() || null, dto.description !== undefined, dto.description?.trim() || null, dto.phone?.trim() || null, dto.address?.trim() || null],
    );
    return result.rows[0];
  }

  async createCategory(userId: number, dto: CreateCategoryDto) {
    const restaurant = await this.restaurantFor(userId);
    try {
      const result = await this.pool.query(
        `INSERT INTO "MenuCategory" ("name", "sortOrder", "isActive", "restaurantId", "createdAt", "updatedAt")
         VALUES ($1, $2, TRUE, $3, NOW(), NOW())
         RETURNING "id", "name", "sortOrder", "isActive"`,
        [dto.name.trim(), dto.sortOrder ?? 0, restaurant.id],
      );
      return result.rows[0];
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        throw new ConflictException('A category with this name already exists');
      }
      throw error;
    }
  }

  async updateCategory(userId: number, categoryId: number, dto: Partial<CreateCategoryDto> & { isActive?: boolean }) {
    const restaurant = await this.restaurantFor(userId);
    const result = await this.pool.query(
      `UPDATE "MenuCategory"
       SET "name" = COALESCE($3, "name"),
           "sortOrder" = COALESCE($4, "sortOrder"),
           "isActive" = COALESCE($5, "isActive"),
           "updatedAt" = NOW()
       WHERE "id" = $1 AND "restaurantId" = $2
       RETURNING "id", "name", "sortOrder", "isActive"`,
      [categoryId, restaurant.id, dto.name?.trim() || null, dto.sortOrder ?? null, dto.isActive ?? null],
    );
    if (!result.rows[0]) throw new NotFoundException('Category not found');
    return result.rows[0];
  }

  async createProduct(userId: number, dto: CreateProductDto) {
    const restaurant = await this.restaurantFor(userId);
    const category = await this.pool.query(
      `SELECT "id" FROM "MenuCategory" WHERE "id" = $1 AND "restaurantId" = $2 AND "isActive" = TRUE`,
      [dto.categoryId, restaurant.id],
    );
    if (!category.rows[0]) throw new NotFoundException('Active category not found in your restaurant');
    const result = await this.pool.query(
      `INSERT INTO "Product"
       ("name", "description", "priceNgwee", "imageUrl", "isAvailable", "restaurantId", "categoryId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, TRUE, $5, $6, NOW(), NOW())
       RETURNING "id", "name", "description", "priceNgwee", "imageUrl", "isAvailable", "categoryId"`,
      [dto.name.trim(), dto.description?.trim() || null, dto.priceNgwee, dto.imageUrl || null, restaurant.id, dto.categoryId],
    );
    return result.rows[0];
  }

  async updateProduct(userId: number, productId: number, dto: Partial<CreateProductDto> & { isAvailable?: boolean }) {
    const restaurant = await this.restaurantFor(userId);
    if (dto.categoryId !== undefined) {
      const category = await this.pool.query(
        `SELECT "id" FROM "MenuCategory" WHERE "id" = $1 AND "restaurantId" = $2`,
        [dto.categoryId, restaurant.id],
      );
      if (!category.rows[0]) throw new NotFoundException('Category not found in your restaurant');
    }
    const result = await this.pool.query(
      `UPDATE "Product"
       SET "name" = COALESCE($3, "name"),
           "description" = CASE WHEN $4::boolean THEN $5 ELSE "description" END,
           "priceNgwee" = COALESCE($6, "priceNgwee"),
           "imageUrl" = CASE WHEN $7::boolean THEN $8 ELSE "imageUrl" END,
           "categoryId" = COALESCE($9, "categoryId"),
           "isAvailable" = COALESCE($10, "isAvailable"),
           "updatedAt" = NOW()
       WHERE "id" = $1 AND "restaurantId" = $2
       RETURNING "id", "name", "description", "priceNgwee", "imageUrl", "isAvailable", "categoryId"`,
      [productId, restaurant.id, dto.name?.trim() || null, dto.description !== undefined, dto.description?.trim() || null, dto.priceNgwee ?? null, dto.imageUrl !== undefined, dto.imageUrl || null, dto.categoryId ?? null, dto.isAvailable ?? null],
    );
    if (!result.rows[0]) throw new NotFoundException('Product not found');
    return result.rows[0];
  }

  async deleteProduct(userId: number, productId: number) {
    const restaurant = await this.restaurantFor(userId);
    const result = await this.pool.query(
      `DELETE FROM "Product" WHERE "id" = $1 AND "restaurantId" = $2 RETURNING "id"`,
      [productId, restaurant.id],
    );
    if (!result.rows[0]) throw new NotFoundException('Product not found');
    return { deleted: true, id: productId };
  }
}
