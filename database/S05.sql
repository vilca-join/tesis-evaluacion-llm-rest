CREATE TABLE products (
  sku varchar(8) COLLATE "C" PRIMARY KEY,
  price_cents integer NOT NULL CHECK (price_cents BETWEEN 1 AND 100000)
);
