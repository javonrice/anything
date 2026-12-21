-- Project-car SaaS: core schema (PostgreSQL 16+). Draft for the proof of concept.
-- Design rule: a VISUAL preview, a CATALOG match and a PHYSICAL fit are three different
-- facts with three different sources. They live in separate tables and are never merged.

create extension if not exists pgcrypto;

-- ---------- Vehicles ----------
-- One row per real-world configuration we can describe (year/make/model/body/engine).
create table vehicle_config (
  id              uuid primary key default gen_random_uuid(),
  year            smallint not null,
  make            text not null,            -- 'Buick'
  model           text not null,            -- 'Regal'
  body_style      text,                     -- 'coupe' | 'sedan' ... as the source says
  series_code     text,                     -- e.g. GM series/body code from the VIN or trim tag
  engine_code     text,                     -- VIN engine character, uninterpreted unless sourced
  platform        text,                     -- 'GM A-body (1973-77 Colonnade)'
  notes           text
);

-- Every external identifier for a vehicle, with where it came from.
-- Lets ids pass between providers without pretending they are the same thing.
create table vehicle_external_id (
  vehicle_id  uuid references vehicle_config(id) on delete cascade,
  provider    text not null,   -- 'aces_vcdb' | 'wheel_size' | 'ebay_compat' | 'nhtsa_vpic' | 'internal'
  id_type     text not null,   -- 'BaseVehicleID' | 'SubModelID' | 'trim_slug' | 'ebay_epid' ...
  value       text not null,
  fetched_at  timestamptz not null default now(),
  primary key (vehicle_id, provider, id_type, value)
);

-- Measured or published dimensions. Each value carries a source; nothing is typed in from memory.
create table vehicle_spec (
  id          bigserial primary key,
  vehicle_id  uuid references vehicle_config(id) on delete cascade,
  field       text not null,     -- 'wheelbase_in' | 'bolt_pattern' | 'center_bore_mm' | 'front_track_in' ...
  value_num   numeric,
  value_text  text,
  source_kind text not null check (source_kind in ('provider','document','owner_measured','scan_derived')),
  source_ref  text not null,     -- URL, document page, or measurement record id
  confidence  text not null check (confidence in ('verified','reported','estimated')),
  created_at  timestamptz not null default now()
);

-- ---------- The user's actual car ----------
create table app_user (id uuid primary key default gen_random_uuid(), email text unique not null, created_at timestamptz default now());

create table project_car (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references app_user(id),
  vehicle_id    uuid references vehicle_config(id),   -- null for an unsupported car until identified
  vin_raw       text,                                  -- stored as entered; 13 chars pre-1981
  vin_decode    jsonb,                                  -- positional decode + which table each field came from
  nickname      text,
  created_at    timestamptz default now()
);

-- Things the owner changed on the real car (swapped axle, bigger brakes). Overrides catalog assumptions.
create table car_modification (
  id            bigserial primary key,
  car_id        uuid references project_car(id) on delete cascade,
  system        text not null,     -- 'rear_axle' | 'brakes_front' | 'engine' | 'suspension_front'
  description   text not null,     -- 'Ford 9in, 5x4.5 bolt pattern, 58.5in flange-to-flange (owner measured)'
  invalidates   text[] not null default '{}',  -- fitment fields this change makes stale, e.g. {'bolt_pattern','rear_track'}
  evidence_ref  text
);

-- ---------- 3D assets ----------
create table asset (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('base_body','part','splat','scan_mesh','ai_mesh','cad','reference_image','video')),
  storage_key   text not null,          -- R2 object key
  format        text not null,          -- glb | spz | ply | step | jpg | mp4
  license       text not null,          -- 'owned' | 'user_upload' | 'CC-BY-4.0' | 'vendor:<id>'
  attribution   text,
  scale_method  text,                   -- 'marker' | 'lidar' | 'known_wheelbase' | 'none'
  scale_error_pct numeric,              -- measured disagreement between two scale methods
  fit_grade     text not null default 'visual_only' check (fit_grade in ('visual_only','approx','measured')),
  created_by    uuid references app_user(id),
  created_at    timestamptz default now()
);

-- Named attach points ("slots") on a base body: hub centres, bumper mounts, seat rails.
create table slot (
  id            bigserial primary key,
  base_asset_id uuid references asset(id) on delete cascade,
  name          text not null,          -- 'wheel_fl' | 'bumper_front' | 'seat_front' | 'brake_fl'
  transform     jsonb not null,         -- position/rotation in metres, glTF node name
  envelope      jsonb,                  -- clearance volume used for visual clash checks
  unique (base_asset_id, name)
);

-- ---------- Parts: catalog side ----------
create table part (
  id            uuid primary key default gen_random_uuid(),
  brand         text,
  mpn           text,                   -- manufacturer part number as published
  category      text not null,          -- 'wheel' | 'tire' | 'brake_kit' | 'axle' | 'body_kit' | 'seat' ...
  title         text not null,
  attributes    jsonb not null default '{}',  -- diameter_in, width_in, offset_mm, bolt_pattern, rotor_in, min_wheel_in ...
  asset_id      uuid references asset(id),    -- 3D stand-in, may be parametric
  source        text not null,                -- 'ebay' | 'affiliate_feed:<x>' | 'user_upload' | 'manual'
  source_ref    text not null,
  unique (brand, mpn)
);

create table part_listing (                -- price / stock snapshot. Short TTL, provider rules apply.
  id            bigserial primary key,
  part_id       uuid references part(id) on delete cascade,
  provider      text not null,
  provider_item_id text not null,
  url           text not null,
  price_cents   integer,
  currency      char(3),
  in_stock      boolean,
  fetched_at    timestamptz not null default now(),
  expires_at    timestamptz not null      -- enforce each provider's caching limit
);

-- ---------- The three separate truths ----------
-- 1) Catalog: a provider claims this part fits this vehicle.
create table catalog_fitment (
  id            bigserial primary key,
  part_id       uuid references part(id) on delete cascade,
  vehicle_id    uuid references vehicle_config(id) on delete cascade,
  provider      text not null,
  position      text,                    -- 'front' | 'rear' | 'front left' ...
  qualifiers    jsonb default '{}',      -- ACES-style notes: 'w/ disc brakes', 'exc. HD suspension'
  source_ref    text not null,
  fetched_at    timestamptz not null default now()
);

-- 2) Visual: we can draw this part on this car (it has a mesh and a slot).
create table visual_binding (
  part_id       uuid references part(id) on delete cascade,
  slot_id       bigint references slot(id) on delete cascade,
  transform     jsonb,
  primary key (part_id, slot_id)
);

-- 3) Physical: a measured or rule-based check against THIS car, including its modifications.
create table fit_check (
  id            bigserial primary key,
  car_id        uuid references project_car(id) on delete cascade,
  part_id       uuid references part(id) on delete cascade,
  rule          text not null,          -- 'bolt_pattern_match' | 'caliper_clearance' | 'tire_arch_gap'
  result        text not null check (result in ('pass','fail','warn','unknown')),
  inputs        jsonb not null,         -- every number used, with its vehicle_spec / measurement id
  explanation   text not null,
  checked_at    timestamptz default now()
);

-- ---------- Builds and edits ----------
create table build (
  id            uuid primary key default gen_random_uuid(),
  car_id        uuid references project_car(id) on delete cascade,
  name          text not null,
  created_at    timestamptz default now()
);

-- Append-only edit log. AI and manual edits share one format, so undo/redo and audit are free.
create table build_edit (
  id            bigserial primary key,
  build_id      uuid references build(id) on delete cascade,
  author        text not null check (author in ('user','ai')),
  prompt        text,                   -- the plain-English request, when author = 'ai'
  patch         jsonb not null,         -- {op:'set_part', slot:'wheel_fl', part_id:...} | {op:'set_material', ...}
  created_at    timestamptz default now()
);

create index on catalog_fitment (vehicle_id);
create index on catalog_fitment (part_id);
create index on vehicle_spec (vehicle_id, field);
create index on part using gin (attributes);
