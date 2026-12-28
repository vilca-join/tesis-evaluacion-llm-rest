CREATE TABLE bookings (
  code varchar(8) COLLATE "C" PRIMARY KEY,
  room text COLLATE "C" NOT NULL CHECK (room IN ('NORTE','SUR')),
  start_slot integer NOT NULL CHECK (start_slot BETWEEN 0 AND 47),
  end_slot integer NOT NULL CHECK (end_slot BETWEEN 1 AND 48)
);
