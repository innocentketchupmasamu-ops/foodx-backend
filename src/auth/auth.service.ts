import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const scrypt = promisify(scryptCallback);
type UserRecord = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  passwordHash: string;
  role: 'CUSTOMER' | 'ADMIN';
};

@Injectable()
export class AuthService {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });

  private get jwtSecret(): string {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException('JWT_ACCESS_SECRET must contain at least 32 characters');
    }
    return secret;
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = (await scrypt(password, salt, 64)) as Buffer;
    return `scrypt:${salt}:${derived.toString('hex')}`;
  }

  private async verifyPassword(password: string, stored: string): Promise<boolean> {
    const [algorithm, salt, hash] = stored.split(':');
    if (algorithm !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'hex');
    const actual = (await scrypt(password, salt, expected.length)) as Buffer;
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private signAccessToken(user: Pick<UserRecord, 'id' | 'role'>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(JSON.stringify({
      sub: user.id,
      role: user.role,
      iat: now,
      exp: now + 900,
    })).toString('base64url');
    const unsigned = `${header}.${payload}`;
    const signature = createHmac('sha256', this.jwtSecret).update(unsigned).digest('base64url');
    return `${unsigned}.${signature}`;
  }

  verifyAccessToken(token: string): { sub: number; role: 'CUSTOMER' | 'ADMIN' } {
    const parts = token.split('.');
    if (parts.length !== 3) throw new UnauthorizedException('Invalid access token');
    const [header, payload, signature] = parts;
    const expected = createHmac('sha256', this.jwtSecret).update(`${header}.${payload}`).digest();
    let actual: Buffer;
    try { actual = Buffer.from(signature, 'base64url'); } catch { throw new UnauthorizedException('Invalid access token'); }
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new UnauthorizedException('Invalid access token');
    }
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
        sub: number; role: 'CUSTOMER' | 'ADMIN'; exp: number;
      };
      if (!Number.isInteger(data.sub) || data.exp <= Math.floor(Date.now() / 1000)) {
        throw new Error('Expired token');
      }
      return { sub: data.sub, role: data.role };
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  async register(dto: RegisterDto) {
    const email = dto.email?.trim().toLowerCase() || null;
    const phone = dto.phone?.trim() || null;
    if (!email && !phone) {
      throw new ConflictException('Provide at least an email address or phone number');
    }

    const passwordHash = await this.hashPassword(dto.password);
    try {
      const result = await this.pool.query<UserRecord>(
        `INSERT INTO "User" ("name", "email", "phone", "passwordHash", "role", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, 'CUSTOMER', NOW(), NOW())
         RETURNING "id", "name", "email", "phone", "passwordHash", "role"`,
        [dto.name.trim(), email, phone, passwordHash],
      );
      const user = result.rows[0];
      return {
        user: this.publicUser(user),
        accessToken: this.signAccessToken(user),
        tokenType: 'Bearer',
        expiresIn: 900,
      };
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        throw new ConflictException('An account with that email address or phone number already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const identifier = dto.identifier.trim();
    const result = await this.pool.query<UserRecord>(
      `SELECT "id", "name", "email", "phone", "passwordHash", "role"
       FROM "User" WHERE LOWER("email") = LOWER($1) OR "phone" = $1 LIMIT 1`,
      [identifier],
    );
    const user = result.rows[0];
    if (!user || !(await this.verifyPassword(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }
    return {
      user: this.publicUser(user),
      accessToken: this.signAccessToken(user),
      tokenType: 'Bearer',
      expiresIn: 900,
    };
  }

  async findPublicUser(id: number) {
    const result = await this.pool.query<UserRecord>(
      `SELECT "id", "name", "email", "phone", "passwordHash", "role"
       FROM "User" WHERE "id" = $1 LIMIT 1`,
      [id],
    );
    const user = result.rows[0];
    if (!user) throw new UnauthorizedException('User account no longer exists');
    return this.publicUser(user);
  }

  private publicUser(user: UserRecord) {
    return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role };
  }
}
