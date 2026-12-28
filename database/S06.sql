CREATE TABLE items (
  sku varchar(8) COLLATE "C" PRIMARY KEY,
  stock integer NOT NULL CHECK (stock BETWEEN 0 AND 100)
);
CREATE TABLE orders (
  code varchar(8) COLLATE "C" PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('pending','confirmed','cancelled'))
);
CREATE TABLE order_lines (
  order_code varchar(8) NOT NULL REFERENCES orders(code),
  sku varchar(8) NOT NULL REFERENCES items(sku),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  position integer NOT NULL CHECK (position BETWEEN 1 AND 5),
  PRIMARY KEY (order_code, sku),
  UNIQUE (order_code, position)
);
