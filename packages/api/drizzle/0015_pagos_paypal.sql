ALTER TABLE "course_payments" ADD COLUMN "provider" varchar(20) DEFAULT 'mercadopago' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_payments" ADD COLUMN "currency" varchar(3) DEFAULT 'CLP' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_payments" ADD COLUMN "amount_usd_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "course_payments" ADD COLUMN "buyer_info" text;