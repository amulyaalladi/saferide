-- SafeRide schema (MySQL 8+)
-- Timestamps are stored as BIGINT milliseconds since epoch to match the JavaScript client.

CREATE TABLE IF NOT EXISTS school (
  id         TINYINT      NOT NULL PRIMARY KEY DEFAULT 1,
  name       VARCHAR(150) NOT NULL,
  lat        DOUBLE       NOT NULL,
  lng        DOUBLE       NOT NULL,
  CONSTRAINT school_singleton CHECK (id = 1)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id             VARCHAR(40)  NOT NULL PRIMARY KEY,
  role           ENUM('admin','driver','parent') NOT NULL,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  phone          VARCHAR(40)  NOT NULL DEFAULT '',
  password_hash  VARCHAR(100) NOT NULL,
  status         ENUM('pending','approved','revoked') NOT NULL DEFAULT 'pending',
  license_no     VARCHAR(60)  NULL,
  alert_prefs    JSON         NULL,
  created_at     BIGINT       NOT NULL,
  UNIQUE KEY users_email_uq (email),
  KEY users_role_status_idx (role, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS buses (
  id               VARCHAR(40)  NOT NULL PRIMARY KEY,
  number           VARCHAR(40)  NOT NULL,
  model            VARCHAR(120) NOT NULL DEFAULT '',
  capacity         INT          NOT NULL DEFAULT 0,
  route_name       VARCHAR(150) NOT NULL DEFAULT '',
  color            VARCHAR(9)   NOT NULL DEFAULT '#0ea5e9',
  driver_id        VARCHAR(40)  NULL,
  insurance_expiry DATE         NULL,
  fitness_expiry   DATE         NULL,
  created_at       BIGINT       NOT NULL,
  UNIQUE KEY buses_number_uq (number),
  UNIQUE KEY buses_driver_uq (driver_id),
  CONSTRAINT buses_driver_fk FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bus_stops (
  id          VARCHAR(40)  NOT NULL PRIMARY KEY,
  bus_id      VARCHAR(40)  NOT NULL,
  sort_order  INT          NOT NULL,
  name        VARCHAR(150) NOT NULL,
  lat         DOUBLE       NOT NULL,
  lng         DOUBLE       NOT NULL,
  KEY bus_stops_bus_idx (bus_id, sort_order),
  CONSTRAINT bus_stops_bus_fk FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bus_images (
  id          VARCHAR(40)  NOT NULL PRIMARY KEY,
  bus_id      VARCHAR(40)  NOT NULL,
  url         VARCHAR(255) NOT NULL,
  created_at  BIGINT       NOT NULL,
  KEY bus_images_bus_idx (bus_id, created_at),
  CONSTRAINT bus_images_bus_fk FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS students (
  id            VARCHAR(40)  NOT NULL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  grade         VARCHAR(20)  NOT NULL DEFAULT '',
  roll_no       VARCHAR(40)  NOT NULL DEFAULT '',
  bus_id        VARCHAR(40)  NULL,
  parent_id     VARCHAR(40)  NULL,
  parent_name   VARCHAR(120) NOT NULL DEFAULT '',
  parent_email  VARCHAR(190) NOT NULL DEFAULT '',
  parent_phone  VARCHAR(40)  NOT NULL DEFAULT '',
  home_address  VARCHAR(255) NOT NULL DEFAULT '',
  home_lat      DOUBLE       NULL,
  home_lng      DOUBLE       NULL,
  photo_url     VARCHAR(255) NULL,
  created_at    BIGINT       NOT NULL,
  KEY students_bus_idx (bus_id),
  KEY students_parent_idx (parent_id),
  KEY students_parent_email_idx (parent_email),
  CONSTRAINT students_bus_fk    FOREIGN KEY (bus_id)    REFERENCES buses(id) ON DELETE SET NULL,
  CONSTRAINT students_parent_fk FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- No FK to students on purpose: attendance history is kept when a student is removed.
CREATE TABLE IF NOT EXISTS attendance (
  student_id  VARCHAR(40) NOT NULL,
  att_date    CHAR(10)    NOT NULL,              -- YYYY-MM-DD in APP_TIMEZONE
  status      ENUM('present','absent') NOT NULL,
  boarded_at  BIGINT      NULL,
  dropped_at  BIGINT      NULL,
  marked_at   BIGINT      NULL,
  PRIMARY KEY (student_id, att_date),
  KEY attendance_date_idx (att_date)
) ENGINE=InnoDB;

-- One row per (student, day, distance) so each distance alert is sent only once per day.
CREATE TABLE IF NOT EXISTS alert_flags (
  student_id  VARCHAR(40) NOT NULL,
  att_date    CHAR(10)    NOT NULL,
  threshold_m INT         NOT NULL,
  created_at  BIGINT      NOT NULL,
  PRIMARY KEY (student_id, att_date, threshold_m)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id          VARCHAR(40)  NOT NULL PRIMARY KEY,
  user_id     VARCHAR(40)  NOT NULL,
  type        VARCHAR(20)  NOT NULL,
  title       VARCHAR(150) NOT NULL,
  message     VARCHAR(500) NOT NULL,
  meta        JSON         NULL,
  created_at  BIGINT       NOT NULL,
  is_read     TINYINT(1)   NOT NULL DEFAULT 0,
  KEY notifications_user_idx (user_id, created_at),
  KEY notifications_created_idx (created_at),
  CONSTRAINT notifications_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Latest known position per bus.
CREATE TABLE IF NOT EXISTS tracking (
  bus_id      VARCHAR(40) NOT NULL PRIMARY KEY,
  lat         DOUBLE      NOT NULL,
  lng         DOUBLE      NOT NULL,
  active      TINYINT(1)  NOT NULL DEFAULT 0,
  trip_mode   VARCHAR(10) NOT NULL DEFAULT 'simulate',
  speed_kmh   DOUBLE      NULL,
  progress    DOUBLE      NULL,
  accuracy_m  DOUBLE      NULL,
  auto_drop   TINYINT(1)  NOT NULL DEFAULT 1,
  started_at  BIGINT      NULL,
  updated_at  BIGINT      NOT NULL,
  CONSTRAINT tracking_bus_fk FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE
) ENGINE=InnoDB;
