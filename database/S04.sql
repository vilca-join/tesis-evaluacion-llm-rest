CREATE TABLE sessions (
  code varchar(8) COLLATE "C" PRIMARY KEY,
  capacity integer NOT NULL CHECK (capacity BETWEEN 1 AND 5)
);
CREATE TABLE reservations (
  session_code varchar(8) NOT NULL REFERENCES sessions(code),
  participant_code varchar(8) NOT NULL,
  status text NOT NULL CHECK (status IN ('confirmed','waitlisted','cancelled')),
  arrival_order integer GENERATED ALWAYS AS IDENTITY UNIQUE,
  PRIMARY KEY (session_code, participant_code)
);
