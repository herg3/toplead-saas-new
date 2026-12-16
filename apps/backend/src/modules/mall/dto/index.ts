import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  Matches,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateMallSettingsDto {
  @ApiPropertyOptional({ description: 'Whether express delivery is supported' })
  @IsOptional()
  @IsBoolean()
  supportExpress?: boolean;

  @ApiPropertyOptional({ description: 'Order notice shown at checkout' })
  @IsOptional()
  @IsString()
  orderNotice?: string;

  @ApiPropertyOptional({ description: 'After-sale policy text' })
  @IsOptional()
  @IsString()
  afterSalePolicy?: string;

  @ApiPropertyOptional({ description: 'Auto confirm days after shipping', default: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  @Type(() => Number)
  autoConfirmDays?: number;
}

export class CreateMallCategoryDto {
  @ApiPropertyOptional({ description: 'Category name' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'Sort order', default: 0 })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Status: 0 disabled, 1 enabled', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status?: number;
}

export class UpdateMallCategoryDto {
  @ApiPropertyOptional({ description: 'Category name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Sort order' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Status: 0 disabled, 1 enabled' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status?: number;
}

export class UpsertMallProductDto {
  @ApiPropertyOptional({ description: 'Category id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  categoryId?: number;

  @ApiPropertyOptional({ description: 'Product name' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'Product subtitle' })
  @IsOptional()
  @IsString()
  subtitle?: string;

  @ApiPropertyOptional({ description: 'Cover image url' })
  @IsOptional()
  @IsString()
  @Matches(/^(https?:\/\/|\/uploads\/).+/i, { message: 'cover must be a valid URL or upload path' })
  cover?: string;

  @ApiPropertyOptional({ description: 'Gallery image urls' })
  @IsOptional()
  @IsArray()
  images?: string[];

  @ApiPropertyOptional({ description: 'Product detail content' })
  @IsOptional()
  @IsString()
  detail?: string;

  @ApiPropertyOptional({ description: 'Product type', default: 'PHYSICAL' })
  @IsOptional()
  @IsIn(['PHYSICAL', 'VIRTUAL'])
  type?: 'PHYSICAL' | 'VIRTUAL';

  @ApiPropertyOptional({ description: 'Sale status: 0 disabled, 1 enabled', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  @Type(() => Number)
  status?: number;

  @ApiPropertyOptional({ description: 'Sort order', default: 0 })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Current sale price' })
  @IsNumber()
  @Type(() => Number)
  price!: number;

  @ApiPropertyOptional({ description: 'Original market price' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  marketPrice?: number;

  @ApiPropertyOptional({ description: 'Stock quantity' })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  stock!: number;

  @ApiPropertyOptional({ description: 'Sales count' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  sales?: number;

  @ApiPropertyOptional({ description: 'Weight in kg' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  weight?: number;
}

export class CreateMallAddressDto {
  @ApiPropertyOptional({ description: 'Receiver name' })
  @IsString()
  receiverName!: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ description: 'Province' })
  @IsString()
  province!: string;

  @ApiPropertyOptional({ description: 'City' })
  @IsString()
  city!: string;

  @ApiPropertyOptional({ description: 'District' })
  @IsString()
  district!: string;

  @ApiPropertyOptional({ description: 'Address detail' })
  @IsString()
  detail!: string;

  @ApiPropertyOptional({ description: 'Postal code' })
  @IsOptional()
  @IsString()
  postalCode?: string;

  @ApiPropertyOptional({ description: 'Is default address' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateMallAddressDto {
  @ApiPropertyOptional({ description: 'Receiver name' })
  @IsOptional()
  @IsString()
  receiverName?: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Province' })
  @IsOptional()
  @IsString()
  province?: string;

  @ApiPropertyOptional({ description: 'City' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ description: 'District' })
  @IsOptional()
  @IsString()
  district?: string;

  @ApiPropertyOptional({ description: 'Address detail' })
  @IsOptional()
  @IsString()
  detail?: string;

  @ApiPropertyOptional({ description: 'Postal code' })
  @IsOptional()
  @IsString()
  postalCode?: string;

  @ApiPropertyOptional({ description: 'Is default address' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpsertMallCartItemDto {
  @ApiPropertyOptional({ description: 'Product id' })
  @IsInt()
  @Type(() => Number)
  productId!: number;

  @ApiPropertyOptional({ description: 'Sku id' })
  @IsInt()
  @Type(() => Number)
  skuId!: number;

  @ApiPropertyOptional({ description: 'Quantity' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity!: number;

  @ApiPropertyOptional({ description: 'Selected state' })
  @IsOptional()
  @IsBoolean()
  selected?: boolean;
}

export class UpdateMallCartItemDto {
  @ApiPropertyOptional({ description: 'Quantity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Selected state' })
  @IsOptional()
  @IsBoolean()
  selected?: boolean;
}

export class PreviewMallOrderDto {
  @ApiPropertyOptional({ description: 'Cart item ids' })
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  cartItemIds?: number[];

  @ApiPropertyOptional({ description: 'Buy now product id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  productId?: number;

  @ApiPropertyOptional({ description: 'Buy now sku id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  skuId?: number;

  @ApiPropertyOptional({ description: 'Buy now quantity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Address id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  addressId?: number;

  @ApiPropertyOptional({ description: 'Coupon id' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  couponId?: number;

  @ApiPropertyOptional({ description: 'Points to use' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  usePoints?: number;
}

export class CreateMallOrderDto extends PreviewMallOrderDto {
  @ApiPropertyOptional({ description: 'Order remark' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class ShipMallOrderDto {
  @ApiPropertyOptional({ description: 'Logistics company name' })
  @IsString()
  company!: string;

  @ApiPropertyOptional({ description: 'Tracking number' })
  @IsString()
  trackingNo!: string;

  @ApiPropertyOptional({ description: 'Shipping remark' })
  @IsOptional()
  @IsString()
  remark?: string;

  @ApiPropertyOptional({ description: 'Shipping time in ISO format' })
  @IsOptional()
  @IsDateString()
  shippedAt?: string;
}
