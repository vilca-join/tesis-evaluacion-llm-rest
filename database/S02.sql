CREATE TABLE products (
  sku varchar(8) COLLATE "C" PRIMARY KEY,
  name varchar(60) NOT NULL,
  category text NOT NULL CHECK (category IN ('books','office','home')),
  price_cents integer NOT NULL CHECK (price_cents BETWEEN 1 AND 1000000)
);
