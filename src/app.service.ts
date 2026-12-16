
import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { db } from './prisma/db';

@Injectable()
export class AppService implements OnModuleInit, OnModuleDestroy {
  private databaseConnected = false;

  async onModuleInit() {
    await db.connect();
    this.databaseConnected = true;
    console.log('FoodX database connected successfully!');
  }

  async onModuleDestroy() {
    await db.close();
    this.databaseConnected = false;
  }

  getHello(): string {
    return 'Welcome to FoodX API!';
  }

  getHealth() {
    return {
      status: 'ok',
      service: 'FoodX API',
      database: this.databaseConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
}
