-- Perfil legal del vendedor (art. 53, Ley 1480) y aceptacion versionada de documentos.
-- Campos privados: ninguno se expone en el catalogo publico.

-- Enums
CREATE TYPE "SellerType" AS ENUM ('NATURAL', 'LEGAL');
CREATE TYPE "SellerFormality" AS ENUM ('FORMALIZED', 'UNFORMALIZED');
CREATE TYPE "LegalIdType" AS ENUM ('CC', 'NIT', 'CE', 'PA');
CREATE TYPE "LegalReviewStatus" AS ENUM ('PENDING', 'REVIEWED', 'OBSERVED');
CREATE TYPE "ContractDocumentType" AS ENUM ('TERMS', 'MERCHANT_AGREEMENT', 'PRIVACY');

-- Perfil legal del negocio
ALTER TABLE "business"
  ADD COLUMN "seller_type" "SellerType",
  ADD COLUMN "seller_formality" "SellerFormality",
  ADD COLUMN "legal_name" VARCHAR(160),
  ADD COLUMN "legal_id_type" "LegalIdType",
  ADD COLUMN "legal_id_number" VARCHAR(30),
  ADD COLUMN "rut_number" VARCHAR(30),
  ADD COLUMN "notification_address" VARCHAR(200),
  ADD COLUMN "notification_phone" VARCHAR(20),
  ADD COLUMN "legal_review_status" "LegalReviewStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "legal_reviewed_at" TIMESTAMPTZ(6),
  ADD COLUMN "legal_reviewed_by_user_id" UUID,
  ADD COLUMN "legal_review_note" VARCHAR(500);

ALTER TABLE "business"
  ADD CONSTRAINT "business_legal_reviewed_by_user_id_fkey"
  FOREIGN KEY ("legal_reviewed_by_user_id") REFERENCES "app_user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "business_legal_review_status_idx" ON "business"("legal_review_status");

-- Evidencia del consentimiento en leads (filas previas quedan marcadas como historicas,
-- sin inventar un texto que el comprador no acepto).
ALTER TABLE "lead"
  ADD COLUMN "consent_text" VARCHAR(600),
  ADD COLUMN "consent_version" VARCHAR(30);

UPDATE "lead"
SET "consent_text" = 'Consentimiento registrado antes de la aceptacion versionada (historico)',
    "consent_version" = '0'
WHERE "consent_text" IS NULL;

ALTER TABLE "lead"
  ALTER COLUMN "consent_text" SET NOT NULL,
  ALTER COLUMN "consent_version" SET NOT NULL;

-- Declaracion de procedencia licita en publicaciones
ALTER TABLE "listing" ADD COLUMN "provenance_attested_at" TIMESTAMPTZ(6);

-- Categorias que exigen declaracion de procedencia al publicar (celulares).
ALTER TABLE "category" ADD COLUMN "requires_provenance" BOOLEAN NOT NULL DEFAULT false;

-- Aceptaciones versionadas de documentos legales (inmutables)
CREATE TABLE "contract_acceptance" (
  "id" UUID NOT NULL DEFAULT uuidv7(),
  "user_id" UUID,
  "business_id" UUID,
  "document_type" "ContractDocumentType" NOT NULL,
  "version" VARCHAR(30) NOT NULL,
  "content_hash" CHAR(64) NOT NULL,
  "accepted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ip_hash" CHAR(64) NOT NULL,
  CONSTRAINT "contract_acceptance_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "contract_acceptance"
  ADD CONSTRAINT "contract_acceptance_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "app_user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "contract_acceptance"
  ADD CONSTRAINT "contract_acceptance_business_id_fkey"
  FOREIGN KEY ("business_id") REFERENCES "business"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "contract_acceptance_business_id_document_type_accepted_at_idx"
  ON "contract_acceptance"("business_id", "document_type", "accepted_at");

CREATE INDEX "contract_acceptance_user_id_idx" ON "contract_acceptance"("user_id");
