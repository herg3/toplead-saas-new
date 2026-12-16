import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerAuthGuard } from '../../common/guards/owner-auth.guard';
import { MallService } from './mall.service';
import {
  CreateMallAddressDto,
  CreateMallOrderDto,
  CreateMallCategoryDto,
  PreviewMallOrderDto,
  ShipMallOrderDto,
  UpdateMallAddressDto,
  UpdateMallCartItemDto,
  UpdateMallCategoryDto,
  UpdateMallSettingsDto,
  UpsertMallCartItemDto,
  UpsertMallProductDto,
} from './dto';

@ApiTags('Public Mall')
@Controller('mall/public')
export class MallPublicController {
  constructor(private readonly mallService: MallService) {}

  @Get('config')
  @ApiOperation({ summary: 'Get public mall config by tenant' })
  getPublicConfig(@Query('tenantId') tenantId?: string) {
    const id = Number(tenantId || '0');
    return this.mallService.getPublicConfig(id);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get public mall categories by tenant' })
  getPublicCategories(@Query('tenantId') tenantId?: string) {
    const id = Number(tenantId || '0');
    return this.mallService.getPublicCategories(id);
  }

  @Get('products')
  @ApiOperation({ summary: 'Get public mall products by tenant' })
  getPublicProducts(
    @Query('tenantId') tenantId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.mallService.getPublicProducts(Number(tenantId || '0'), {
      categoryId: categoryId ? Number(categoryId) : undefined,
      keyword,
    });
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get public mall product detail by tenant' })
  getPublicProductDetail(
    @Param('id', ParseIntPipe) id: number,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.mallService.getPublicProductDetail(Number(tenantId || '0'), id);
  }

  @Get('products/:id/reviews')
  @ApiOperation({ summary: 'Get public mall product reviews by tenant' })
  getPublicProductReviews(
    @Param('id', ParseIntPipe) id: number,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.mallService.getPublicProductReviews(Number(tenantId || '0'), id);
  }
}

@ApiTags('Mall')
@ApiBearerAuth()
@UseGuards(OwnerAuthGuard)
@Controller('mall')
export class MallController {
  constructor(private readonly mallService: MallService) {}

  @Get('settings')
  @ApiOperation({ summary: 'Get current tenant mall settings' })
  getSettings(@TenantId() tenantId: number) {
    return this.mallService.getSettings(tenantId);
  }

  @Put('settings')
  @ApiOperation({ summary: 'Update current tenant mall settings' })
  updateSettings(@TenantId() tenantId: number, @Body() body: UpdateMallSettingsDto) {
    return this.mallService.updateSettings(tenantId, body);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get current tenant mall categories' })
  getCategories(@TenantId() tenantId: number) {
    return this.mallService.getCategories(tenantId);
  }

  @Post('categories')
  @ApiOperation({ summary: 'Create current tenant mall category' })
  createCategory(@TenantId() tenantId: number, @Body() body: CreateMallCategoryDto) {
    return this.mallService.createCategory(tenantId, body);
  }

  @Put('categories/:id')
  @ApiOperation({ summary: 'Update current tenant mall category' })
  updateCategory(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMallCategoryDto,
  ) {
    return this.mallService.updateCategory(tenantId, id, body);
  }

  @Delete('categories/:id')
  @ApiOperation({ summary: 'Delete current tenant mall category' })
  removeCategory(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.mallService.removeCategory(tenantId, id);
  }

  @Get('products')
  @ApiOperation({ summary: 'Get current tenant mall products' })
  getProducts(
    @TenantId() tenantId: number,
    @Query('categoryId') categoryId?: string,
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.mallService.getProducts(tenantId, {
      categoryId: categoryId ? Number(categoryId) : undefined,
      status: status ? Number(status) : undefined,
      keyword,
    });
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get current tenant mall product detail' })
  getProductDetail(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.mallService.getProductDetail(tenantId, id);
  }

  @Post('products')
  @ApiOperation({ summary: 'Create current tenant mall product' })
  createProduct(@TenantId() tenantId: number, @Body() body: UpsertMallProductDto) {
    return this.mallService.createProduct(tenantId, body);
  }

  @Put('products/:id')
  @ApiOperation({ summary: 'Update current tenant mall product' })
  updateProduct(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpsertMallProductDto,
  ) {
    return this.mallService.updateProduct(tenantId, id, body);
  }

  @Delete('products/:id')
  @ApiOperation({ summary: 'Delete current tenant mall product' })
  removeProduct(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.mallService.removeProduct(tenantId, id);
  }

  @Get('orders')
  @ApiOperation({ summary: 'Get current tenant mall orders' })
  getOrders(
    @TenantId() tenantId: number,
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.mallService.getOwnerOrders(tenantId, { status, keyword });
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Get current tenant mall order detail' })
  getOrderDetail(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.mallService.getOwnerOrderDetail(tenantId, id);
  }

  @Post('orders/:id/ship')
  @ApiOperation({ summary: 'Ship current tenant mall order' })
  shipOrder(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ShipMallOrderDto,
  ) {
    return this.mallService.shipOrder(tenantId, id, body);
  }

  @Post('orders/:id/close')
  @ApiOperation({ summary: 'Close current tenant pending mall order' })
  closeOrder(@TenantId() tenantId: number, @Param('id', ParseIntPipe) id: number) {
    return this.mallService.closeOrder(tenantId, id);
  }

  @Get('reviews')
  @ApiOperation({ summary: 'Get current tenant mall reviews' })
  getReviews(
    @TenantId() tenantId: number,
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.mallService.getOwnerReviews(tenantId, {
      status: status ? Number(status) : undefined,
      keyword,
    });
  }

  @Post('reviews/:id/audit')
  @ApiOperation({ summary: 'Audit current tenant mall review' })
  auditReview(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: number; rejectReason?: string },
  ) {
    return this.mallService.auditReview(tenantId, id, body);
  }

  @Post('reviews/:id/reply')
  @ApiOperation({ summary: 'Reply current tenant mall review' })
  replyReview(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { reply: string },
  ) {
    return this.mallService.replyReview(tenantId, id, body.reply);
  }
}

@ApiTags('Mall User')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('mall')
export class MallUserController {
  constructor(private readonly mallService: MallService) {}

  @Get('cart')
  @ApiOperation({ summary: 'Get current user mall cart' })
  getCart(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.mallService.getCart(tenantId, userId);
  }

  @Post('cart')
  @ApiOperation({ summary: 'Add item to current user mall cart' })
  addToCart(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: UpsertMallCartItemDto,
  ) {
    return this.mallService.addToCart(tenantId, userId, body);
  }

  @Put('cart/:id')
  @ApiOperation({ summary: 'Update current user mall cart item' })
  updateCartItem(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMallCartItemDto,
  ) {
    return this.mallService.updateCartItem(tenantId, userId, id, body);
  }

  @Delete('cart/:id')
  @ApiOperation({ summary: 'Delete current user mall cart item' })
  removeCartItem(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mallService.removeCartItem(tenantId, userId, id);
  }

  @Get('my/addresses')
  @ApiOperation({ summary: 'Get current user mall addresses' })
  getAddresses(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.mallService.getAddresses(tenantId, userId);
  }

  @Post('my/addresses')
  @ApiOperation({ summary: 'Create current user mall address' })
  createAddress(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: CreateMallAddressDto,
  ) {
    return this.mallService.createAddress(tenantId, userId, body);
  }

  @Put('my/addresses/:id')
  @ApiOperation({ summary: 'Update current user mall address' })
  updateAddress(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMallAddressDto,
  ) {
    return this.mallService.updateAddress(tenantId, userId, id, body);
  }

  @Delete('my/addresses/:id')
  @ApiOperation({ summary: 'Delete current user mall address' })
  removeAddress(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mallService.removeAddress(tenantId, userId, id);
  }

  @Post('orders/preview')
  @ApiOperation({ summary: 'Preview current user mall order' })
  previewOrder(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: PreviewMallOrderDto,
  ) {
    return this.mallService.previewOrder(tenantId, userId, body);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Create current user mall order' })
  createOrder(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Body() body: CreateMallOrderDto,
  ) {
    return this.mallService.createOrder(tenantId, userId, body);
  }

  @Post('orders/:id/mock-pay')
  @ApiOperation({ summary: 'Mock pay current user mall order' })
  mockPayOrder(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mallService.mockPayOrder(tenantId, userId, id);
  }

  @Get('my/orders')
  @ApiOperation({ summary: 'Get current user mall orders' })
  getMyOrders(@TenantId() tenantId: number, @CurrentUser('id') userId: number) {
    return this.mallService.getMyOrders(tenantId, userId);
  }

  @Get('my/orders/:id')
  @ApiOperation({ summary: 'Get current user mall order detail' })
  getMyOrderDetail(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mallService.getOrderDetail(tenantId, userId, id);
  }

  @Post('my/orders/:id/confirm-receipt')
  @ApiOperation({ summary: 'Confirm current user mall order receipt' })
  confirmReceipt(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mallService.confirmReceipt(tenantId, userId, id);
  }

  @Post('my/orders/:id/reviews')
  @ApiOperation({ summary: 'Create current user mall review' })
  createReview(
    @TenantId() tenantId: number,
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) orderId: number,
    @Body() body: { orderItemId: number; rating: number; content: string },
  ) {
    return this.mallService.createReview(tenantId, userId, orderId, body);
  }
}
