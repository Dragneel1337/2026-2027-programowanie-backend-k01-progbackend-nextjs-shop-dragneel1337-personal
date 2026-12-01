-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "total" BIGINT NOT NULL,
    "itemCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "productId" INTEGER,
    "productCode" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lineTotal" BIGINT NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Order_number_key" ON "Order"("number");

-- CreateIndex
CREATE INDEX "Order_userId_createdAt_id_idx" ON "Order"("userId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Order_userId_requestKey_key" ON "Order"("userId", "requestKey");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderItem_productId_idx" ON "OrderItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderItem_orderId_productId_key" ON "OrderItem"("orderId", "productId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Constraints
ALTER TABLE "Order"
ADD CONSTRAINT "order_number_format" CHECK ("number" ~ '^ZAM-[0-9]{8,}$');

ALTER TABLE "Order"
ADD CONSTRAINT "order_request_key_length" CHECK (char_length("requestKey") BETWEEN 8 AND 64);

ALTER TABLE "Order"
ADD CONSTRAINT "order_total_nonnegative" CHECK ("total" >= 0);

ALTER TABLE "Order"
ADD CONSTRAINT "order_item_count_positive" CHECK ("itemCount" > 0);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "orderitem_quantity_range" CHECK ("quantity" BETWEEN 1 AND 99);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "orderitem_unit_price_nonnegative" CHECK ("unitPrice" >= 0);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "orderitem_line_total_exact" CHECK ("lineTotal" = "unitPrice"::bigint * "quantity"::bigint);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "orderitem_snapshot_not_blank" CHECK (btrim("productCode") <> '' AND btrim("productName") <> '');
