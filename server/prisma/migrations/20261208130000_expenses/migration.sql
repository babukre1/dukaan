CREATE TYPE "ExpenseStatus" AS ENUM ('ACTIVE','VOIDED');
CREATE TYPE "ExpenseAction" AS ENUM ('CREATED','UPDATED','VOIDED');
CREATE TABLE expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId" uuid NOT NULL REFERENCES shops(id) ON DELETE RESTRICT,
  name varchar(100) NOT NULL CHECK (length(btrim(name)) > 0),
  code varchar(30),
  "isActive" boolean NOT NULL DEFAULT true,
  "createdAt" timestamptz(3) NOT NULL DEFAULT now(),
  "updatedAt" timestamptz(3) NOT NULL DEFAULT now(),
  UNIQUE (id,"shopId"), UNIQUE ("shopId",code)
);
CREATE UNIQUE INDEX expense_categories_active_name ON expense_categories ("shopId",lower(btrim(name))) WHERE "isActive";
CREATE FUNCTION seed_expense_categories(target_shop uuid) RETURNS void LANGUAGE sql AS $$
  INSERT INTO expense_categories ("shopId",code,name)
  SELECT target_shop,code,name FROM (VALUES
    ('RENT','Rent'),('ELECTRICITY','Electricity'),('WATER','Water'),('INTERNET','Internet & Phone'),
    ('TRANSPORT','Transportation'),('WAGES','Wages'),('MAINTENANCE','Maintenance'),
    ('CLEANING','Cleaning'),('PACKAGING','Packaging'),('OTHER','Other')
  ) AS defaults(code,name) ON CONFLICT DO NOTHING;
$$;
SELECT seed_expense_categories(id) FROM shops;
CREATE FUNCTION seed_new_shop_expenses() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM seed_expense_categories(NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER seed_new_shop_expenses AFTER INSERT ON shops FOR EACH ROW EXECUTE FUNCTION seed_new_shop_expenses();

CREATE TABLE expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId" uuid NOT NULL REFERENCES shops(id) ON DELETE RESTRICT,
  "categoryId" uuid NOT NULL,
  amount decimal(18,2) NOT NULL CHECK (amount > 0 AND amount <> 'NaN'::numeric),
  "currencyCode" char(3) NOT NULL,
  description varchar(250) NOT NULL CHECK (length(btrim(description)) > 0),
  "expenseDate" date NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL,
  reference varchar(100),
  notes varchar(1000),
  status "ExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  "createdByUserId" uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  "voidedByUserId" uuid REFERENCES users(id) ON DELETE RESTRICT,
  "voidedAt" timestamptz(3),
  "voidReason" varchar(500),
  "createdAt" timestamptz(3) NOT NULL DEFAULT now(),
  "updatedAt" timestamptz(3) NOT NULL DEFAULT now(),
  UNIQUE (id,"shopId"),
  FOREIGN KEY ("categoryId","shopId") REFERENCES expense_categories(id,"shopId") ON DELETE RESTRICT,
  CHECK ((status = 'ACTIVE' AND "voidedAt" IS NULL AND "voidedByUserId" IS NULL AND "voidReason" IS NULL)
      OR (status = 'VOIDED' AND "voidedAt" IS NOT NULL AND "voidedByUserId" IS NOT NULL AND length(btrim(COALESCE("voidReason",''))) > 0))
);
CREATE INDEX expenses_shop_date ON expenses ("shopId","expenseDate" DESC,id DESC);
CREATE INDEX expenses_shop_category_date ON expenses ("shopId","categoryId","expenseDate" DESC);
CREATE INDEX expenses_shop_status_date ON expenses ("shopId",status,"expenseDate" DESC);

CREATE TABLE expense_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "shopId" uuid NOT NULL,
  "expenseId" uuid NOT NULL,
  action "ExpenseAction" NOT NULL,
  "previousValues" jsonb,
  "newValues" jsonb NOT NULL,
  reason varchar(500),
  "performedByUserId" uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  "operationKey" varchar(120),
  "payloadHash" char(64),
  "createdAt" timestamptz(3) NOT NULL DEFAULT now(),
  FOREIGN KEY ("expenseId","shopId") REFERENCES expenses(id,"shopId") ON DELETE RESTRICT,
  UNIQUE ("shopId",action,"operationKey")
);
CREATE INDEX expense_audit_history ON expense_audit_logs ("shopId","expenseId","createdAt" DESC);

