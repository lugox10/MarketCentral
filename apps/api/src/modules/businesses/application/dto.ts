import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  AMVA_CITIES,
  type AmvaCity,
  BUSINESS_STATUSES,
  type BusinessStatus,
  LEGAL_ID_TYPES,
  LEGAL_NAME_MAX,
  LEGAL_REVIEW_NOTE_MAX,
  LEGAL_REVIEW_STATUSES,
  NOTIFICATION_ADDRESS_MAX,
  SELLER_FORMALITIES,
  SELLER_TYPES,
  type LegalIdType,
  type LegalReviewStatus,
  type SellerFormality,
  type SellerType,
} from '../domain/business.js';

const WHATSAPP_PATTERN = /^(\+?57)?[\s-]?3\d{2}[\s-]?\d{3}[\s-]?\d{4}$/;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Bloque de identificación del oferente (art. 53, Ley 1480). */
export class LegalProfileDto {
  @ApiProperty({ type: String, enum: SELLER_TYPES, example: 'NATURAL' })
  @IsIn(SELLER_TYPES)
  sellerType!: SellerType;

  @ApiProperty({
    type: String,
    enum: SELLER_FORMALITIES,
    example: 'UNFORMALIZED',
    description: 'Formalizado = tiene RUT/matrícula; no se muestra en el catálogo.',
  })
  @IsIn(SELLER_FORMALITIES)
  sellerFormality!: SellerFormality;

  @ApiProperty({
    type: String,
    example: 'María Fernanda Gómez',
    maxLength: LEGAL_NAME_MAX,
    description: 'Nombre completo o razón social legal (distinto del nombre comercial).',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(LEGAL_NAME_MAX)
  @Transform(trim)
  legalName!: string;

  @ApiProperty({ type: String, enum: LEGAL_ID_TYPES, example: 'CC' })
  @IsIn(LEGAL_ID_TYPES)
  legalIdType!: LegalIdType;

  @ApiProperty({ type: String, example: '1017234567', maxLength: 30 })
  @IsString()
  @MinLength(5)
  @MaxLength(30)
  @Transform(trim)
  legalIdNumber!: string;

  @ApiPropertyOptional({ type: String, example: '900123456', maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  @Transform(trim)
  rutNumber?: string | null;

  @ApiProperty({
    type: String,
    example: 'Calle 70 # 45-12, local 3, Medellín',
    maxLength: NOTIFICATION_ADDRESS_MAX,
  })
  @IsString()
  @MinLength(5)
  @MaxLength(NOTIFICATION_ADDRESS_MAX)
  @Transform(trim)
  notificationAddress!: string;

  @ApiProperty({ type: String, example: '3001234567' })
  @IsString()
  @Matches(WHATSAPP_PATTERN, { message: 'notificationPhone debe ser un celular colombiano' })
  notificationPhone!: string;
}

export class CreateBusinessDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Vertical donde opera el negocio' })
  @IsUUID()
  verticalId!: string;

  @ApiProperty({ type: String, example: 'Prendería La 70', minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;

  @ApiProperty({ type: String, enum: AMVA_CITIES, example: 'MEDELLIN' })
  @IsIn(AMVA_CITIES)
  city!: AmvaCity;

  @ApiProperty({
    type: String,
    example: 'Calle 70 # 45-12, local 3',
    minLength: 5,
    maxLength: 160,
    description: 'Obligatoria: se usa para detectar negocios duplicados',
  })
  @IsString()
  @MinLength(5)
  @MaxLength(160)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  addressLine!: string;

  @ApiProperty({
    type: String,
    example: '3001234567',
    description: 'Celular colombiano (se normaliza a +57…)',
  })
  @IsString()
  @Matches(WHATSAPP_PATTERN, { message: 'whatsapp debe ser un celular colombiano válido' })
  whatsapp!: string;

  @ApiPropertyOptional({
    type: LegalProfileDto,
    description:
      'Identificación del oferente. Si se envía, deben venir todos los campos obligatorios.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LegalProfileDto)
  legal?: LegalProfileDto;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Acepta los Términos, el Acuerdo de Comerciantes y la Política de Privacidad.',
  })
  @IsOptional()
  @IsBoolean()
  acceptTerms?: boolean;
}

export class UpdateBusinessDto {
  @ApiPropertyOptional({ type: String, example: 'Prendería La 70', minLength: 2, maxLength: 80 })
  @ValidateIf((dto: UpdateBusinessDto) => dto.name !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  name?: string;

  @ApiPropertyOptional({ type: String, enum: AMVA_CITIES, example: 'BELLO' })
  @ValidateIf((dto: UpdateBusinessDto) => dto.city !== undefined)
  @IsIn(AMVA_CITIES)
  city?: AmvaCity;

  @ApiPropertyOptional({ type: String, example: 'Carrera 50 # 20-10', maxLength: 160 })
  @ValidateIf((dto: UpdateBusinessDto) => dto.addressLine !== undefined)
  @IsString()
  @MinLength(5)
  @MaxLength(160)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  addressLine?: string;

  @ApiPropertyOptional({ type: String, example: '3001234567' })
  @ValidateIf((dto: UpdateBusinessDto) => dto.whatsapp !== undefined)
  @IsString()
  @Matches(WHATSAPP_PATTERN, { message: 'whatsapp debe ser un celular colombiano válido' })
  whatsapp?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    minLength: 20,
    maxLength: 600,
    description:
      'Descripción pública de la tienda. Cadena vacía o null la borra; si hay texto, entre 20 y 600 caracteres.',
    example: 'Compramos y vendemos tecnología usada con garantía de 30 días.',
  })
  @ValidateIf((dto: UpdateBusinessDto) => dto.description !== undefined && dto.description !== null)
  @IsString()
  @MaxLength(600)
  description?: string | null;
}

export class UpdateBusinessStatusDto {
  @ApiProperty({ type: String, enum: BUSINESS_STATUSES, example: 'SUSPENDED' })
  @IsIn(BUSINESS_STATUSES)
  status!: BusinessStatus;
}

/** Actualización del perfil legal de un negocio ya registrado. */
export class UpdateLegalProfileDto extends LegalProfileDto {
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Acepta los documentos legales vigentes si aún no lo había hecho.',
  })
  @IsOptional()
  @IsBoolean()
  acceptTerms?: boolean;
}

/** Revisión documental del perfil legal (solo SUPER_ADMIN). */
export class ReviewLegalProfileDto {
  @ApiProperty({ type: String, enum: LEGAL_REVIEW_STATUSES, example: 'REVIEWED' })
  @IsIn(LEGAL_REVIEW_STATUSES)
  status!: Exclude<LegalReviewStatus, 'PENDING'>;

  @ApiPropertyOptional({ type: String, maxLength: LEGAL_REVIEW_NOTE_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(LEGAL_REVIEW_NOTE_MAX)
  @Transform(trim)
  note?: string | null;
}

