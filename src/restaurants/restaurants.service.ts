
import { Injectable } from '@nestjs/common';
import { db } from '../prisma/db';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';

@Injectable()
export class RestaurantsService {
  async apply(dto: CreateRestaurantApplicationDto, userId: number) {
    return db.orm.public.RestaurantApplication.create({
      businessName: dto.businessName,
      description: dto.description,
      contactPhone: dto.contactPhone,
      businessAddress: dto.businessAddress,
      applicantId: userId,
    });
  }
}
