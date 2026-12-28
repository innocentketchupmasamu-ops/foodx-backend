import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantApplicationDto } from './dto/create-restaurant-application.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';

@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get()
  listActive() {
    return this.restaurantsService.listActive();
  }

  @Get(':slug')
  findActiveBySlug(@Param('slug') slug: string) {
    return this.restaurantsService.findActiveBySlug(slug);
  }

  @UseGuards(AuthGuard)
  @Post('apply')
  apply(
    @Body() dto: CreateRestaurantApplicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.restaurantsService.apply(dto, user.sub);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Get('admin/applications')
  listApplications() {
    return this.restaurantsService.listApplications();
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Patch('admin/applications/:id/review')
  reviewApplication(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewApplicationDto,
  ) {
    return this.restaurantsService.reviewApplication(id, dto);
  }
}
