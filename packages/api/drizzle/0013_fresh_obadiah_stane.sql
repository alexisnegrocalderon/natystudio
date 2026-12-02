ALTER TABLE "sale_events" ALTER COLUMN "payment_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "sale_events" ADD COLUMN "course_payment_id" integer;--> statement-breakpoint
ALTER TABLE "sale_events" ADD CONSTRAINT "sale_events_course_payment_id_course_payments_id_fk" FOREIGN KEY ("course_payment_id") REFERENCES "public"."course_payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sale_events_course_payment_kind_key" ON "sale_events" USING btree ("course_payment_id","kind");--> statement-breakpoint
ALTER TABLE "sale_events" ADD CONSTRAINT "sale_events_one_source" CHECK (("sale_events"."payment_id" IS NOT NULL) <> ("sale_events"."course_payment_id" IS NOT NULL));