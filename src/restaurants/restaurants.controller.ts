import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @UseGuards(AuthGuard)
  @Post('apply')
  apply(
    @Body() dto: CreateRestaurantApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.restaurantsService.apply(dto, user.sub);
  }
}
