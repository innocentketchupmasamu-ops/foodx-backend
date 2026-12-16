import { Body, Controller, Post } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  /**
   * Temporary public application endpoint.
   *
   * Authentication and deriving the applicant ID from the signed-in user
   * context are added in the Auth implementation. Never accept applicantId
   * from the client.
   */
  @Post('apply')
  apply(@Body() dto: CreateRestaurantApplicationDto) {
    return this.restaurantsService.apply(dto, 1);
  }
}
