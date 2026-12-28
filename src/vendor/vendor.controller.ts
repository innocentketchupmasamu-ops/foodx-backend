import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/current-user.decorator';
import { VendorService } from './vendor.service';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@UseGuards(AuthGuard)
@Controller('vendor')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.vendorService.dashboard(user.sub);
  }

  @Patch('restaurant')
  updateRestaurant(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateRestaurantDto) {
    return this.vendorService.updateRestaurant(user.sub, dto);
  }

  @Post('categories')
  createCategory(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCategoryDto) {
    return this.vendorService.createCategory(user.sub, dto);
  }

  @Patch('categories/:id')
  updateCategory(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) {
    return this.vendorService.updateCategory(user.sub, id, dto);
  }

  @Post('products')
  createProduct(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProductDto) {
    return this.vendorService.createProduct(user.sub, dto);
  }

  @Patch('products/:id')
  updateProduct(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.vendorService.updateProduct(user.sub, id, dto);
  }

  @Delete('products/:id')
  deleteProduct(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseIntPipe) id: number) {
    return this.vendorService.deleteProduct(user.sub, id);
  }
}
