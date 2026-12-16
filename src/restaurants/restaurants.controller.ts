
import { Controller, Post, Body } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';

@Controller('restaurants')
export class RestaurantsController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
  ) {}

  @Post('apply')
  apply(@Body() dto: CreateRestaurantApplicationDto) {
    return this.restaurantsService.apply(dto, 1);
  }
}
