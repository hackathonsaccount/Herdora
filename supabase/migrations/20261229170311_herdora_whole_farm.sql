create extension if not exists citext with schema extensions;
create schema herdora;
revoke all on schema herdora from public,anon,authenticated;
set local search_path=herdora,extensions,pg_catalog;
create table herdora.users(
  id text primary key,
  role text not null,
  email citext unique,
  name text not null,
  hash text,
  scope text not null default '',
  state text not null default 'Active',
  profile text not null default '{}',
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  check (role in ('farmer','vet','practice','admin'))
);
alter table herdora.users enable row level security;
create table herdora.sessions(
  id text primary key,
  principal text not null references users(id),
  current_user_id text not null references users(id),
  visitor text not null,
  expires bigint not null,
  rowid bigint generated always as identity
);
alter table herdora.sessions enable row level security;
create table herdora.attempts(
  key text primary key,
  attempts bigint not null,
  rowid bigint generated always as identity
);
alter table herdora.attempts enable row level security;
create table herdora.farms(
  owner text primary key references users(id),
  name text not null,
  location text not null,
  country text not null,
  species text not null,
  size bigint,
  rowid bigint generated always as identity
);
alter table herdora.farms enable row level security;
create table herdora.groups_(
  owner text not null references farms(owner),
  name citext not null,
  archived bigint not null default 0,
  rowid bigint generated always as identity,
  primary key(owner,name)
);
alter table herdora.groups_ enable row level security;
create table herdora.staff(
  practice text not null references users(id),
  vet text not null references users(id),
  permission text not null,
  rowid bigint generated always as identity,
  primary key(practice,vet)
);
alter table herdora.staff enable row level security;
create table herdora.animals(
  id text primary key,
  owner text not null references farms(owner),
  name text not null,
  tag citext not null,
  species text not null,
  breed text not null,
  herd citext not null,
  status text not null,
  details text not null,
  photo text,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  unique(owner,tag),
  unique(owner,id),
  foreign key(owner,herd) references groups_(owner,name)
);
alter table herdora.animals enable row level security;
create table herdora.appointments(
  id text primary key,
  farmer text not null,
  vet text not null references users(id),
  animal text not null,
  start text not null,
  service text not null,
  concern text not null,
  status text not null,
  price bigint not null,
  commission double precision not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  updated text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  foreign key(farmer,animal) references animals(owner,id)
);
alter table herdora.appointments enable row level security;
create table herdora.records(
  id text primary key,
  animal text not null references animals(id),
  author text not null references users(id),
  kind text not null,
  day text not null,
  description text not null,
  due text,
  notes text not null,
  appointment text unique references appointments(id),
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.records enable row level security;
create table herdora.messages(
  id text primary key,
  appointment text not null references appointments(id),
  author text not null references users(id),
  body text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.messages enable row level security;
create table herdora.notices(
  id text primary key,
  recipient text not null references users(id),
  body text not null,
  link text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.notices enable row level security;
create table herdora.receipts(
  recipient text not null references users(id),
  notice text not null,
  rowid bigint generated always as identity,
  primary key(recipient,notice)
);
alter table herdora.receipts enable row level security;
create table herdora.plans(
  scope text not null,
  name text not null,
  price bigint not null,
  rowid bigint generated always as identity,
  primary key(scope,name)
);
alter table herdora.plans enable row level security;
create table herdora.subscriptions(
  subscriber text primary key references users(id),
  plan text not null,
  status text not null,
  updated text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.subscriptions enable row level security;
create table herdora.transactions_(
  id text primary key,
  subscriber text not null references users(id),
  label text not null,
  price bigint not null,
  appointment text unique references appointments(id),
  status text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.transactions_ enable row level security;
create table herdora.audit(
  id text primary key,
  author text not null references users(id),
  action text not null,
  target text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.audit enable row level security;
create table herdora.inbox(
  id text primary key,
  email text not null,
  body text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.inbox enable row level security;
create table herdora.appointment_practices(
  appointment text primary key references appointments(id),
  practice text not null references users(id),
  rowid bigint generated always as identity
);
alter table herdora.appointment_practices enable row level security;
create table herdora.intake_answers(
  record text not null references records(id),
  position bigint not null,
  question text not null,
  answer text not null,
  rowid bigint generated always as identity,
  primary key(record,position)
);
alter table herdora.intake_answers enable row level security;
create table herdora.attachments(
  id text primary key,
  record text not null references records(id),
  object_key text not null unique,
  filename text not null,
  mime text not null,
  bytes bigint not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.attachments enable row level security;
create table herdora.record_links(
  record text primary key references records(id),
  original text not null references records(id),
  relation text not null,
  rowid bigint generated always as identity,
  check(relation in ('Follow-up','Correction'))
);
alter table herdora.record_links enable row level security;
create table herdora.access_withdrawals(
  appointment text primary key references appointments(id),
  farmer text not null references users(id),
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.access_withdrawals enable row level security;
create table herdora.review_requests(
  id text primary key,
  farmer text not null references farms(owner),
  vet text not null references users(id),
  category text not null,
  herd citext not null,
  message text not null,
  fingerprint text not null,
  state text not null default 'Sent',
  response text,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  updated text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  unique(farmer,vet,fingerprint)
);
alter table herdora.review_requests enable row level security;
create table herdora.review_evidence(
  request text not null references review_requests(id),
  record text not null references records(id),
  rowid bigint generated always as identity,
  primary key(request,record)
);
alter table herdora.review_evidence enable row level security;
create table herdora.field_submissions(
  owner text not null references farms(owner),
  draft text not null,
  record text not null unique references records(id),
  rowid bigint generated always as identity,
  primary key(owner,draft)
);
alter table herdora.field_submissions enable row level security;
create table herdora.pilot_interests(
  id text primary key,
  role text not null,
  email citext not null unique,
  region text not null,
  challenge text not null,
  budget text not null,
  contact bigint not null,
  stage text not null default 'New',
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.pilot_interests enable row level security;
create table herdora.call_rooms(
  appointment text primary key references appointments(id),
  room text not null,
  offer text not null,
  answer text,
  expires bigint not null,
  rowid bigint generated always as identity
);
alter table herdora.call_rooms enable row level security;
create table herdora.stripe_accounts(
  owner text primary key references users(id),
  customer text not null unique,
  subscription text,
  plan text,
  state text not null default 'Pending',
  updated text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.stripe_accounts enable row level security;
create table herdora.stripe_events(
  id text primary key,
  customer text not null,
  kind text not null,
  created bigint not null,
  reference text not null,
  amount bigint,
  currency text,
  rowid bigint generated always as identity
);
alter table herdora.stripe_events enable row level security;
create table herdora.farm_tasks(
  id text primary key,
  owner text not null references farms(owner),
  animal text,
  title text not null,
  due text not null,
  done text,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  foreign key(owner,animal) references animals(owner,id)
);
alter table herdora.farm_tasks enable row level security;
create table herdora.cashbook(
  id text primary key,
  owner text not null references farms(owner),
  direction text not null,
  category text not null,
  amount bigint not null,
  currency text not null,
  day text not null,
  memo text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  animal text references animals(id),
  rowid bigint generated always as identity,
  check(direction in ('Income','Expense')),
  check(amount>0)
);
alter table herdora.cashbook enable row level security;
create table herdora.action_drafts(
  id text primary key,
  owner text not null references farms(owner),
  intent text not null,
  payload text not null,
  expires bigint not null,
  actor text,
  session text,
  started bigint,
  rowid bigint generated always as identity
);
alter table herdora.action_drafts enable row level security;
create table herdora.data_requests(
  id text primary key,
  owner text not null unique references users(id),
  state text not null default 'Requested',
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.data_requests enable row level security;
create table herdora.listings(
  id text primary key,
  supplier text not null references users(id),
  title text not null,
  category text not null,
  unit text not null,
  price bigint not null,
  currency text not null,
  details text not null,
  state text not null default 'Listed',
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  minimum bigint not null default 1,
  delivery text not null default '',
  stock text not null default 'Ask supplier',
  rowid bigint generated always as identity,
  check(price>0)
);
alter table herdora.listings enable row level security;
create table herdora.enquiries(
  id text primary key,
  listing text not null references listings(id),
  farmer text not null references farms(owner),
  qty bigint not null,
  message text not null,
  reply text,
  amount bigint,
  rate bigint not null,
  state text not null default 'Requested',
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  updated text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  shipping bigint,
  expires text,
  eta text,
  terms text,
  rowid bigint generated always as identity,
  check(qty>0)
);
alter table herdora.enquiries enable row level security;
create table herdora.listing_reports(
  id text primary key,
  listing text not null references listings(id),
  author text not null references users(id),
  reason text not null,
  decision text,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.listing_reports enable row level security;
create table herdora.request_events(
  id text primary key,
  request text not null references enquiries(id),
  actor text not null references users(id),
  state text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  unique(request,state)
);
alter table herdora.request_events enable row level security;
create table herdora.farm_members(
  farm text not null references farms(owner),
  actor text not null references users(id),
  access text not null,
  status text not null,
  rowid bigint generated always as identity,
  primary key(farm,actor),
  check(access in ('Owner','Manager','Worker')),
  check(status in ('Invited','Active','Revoked'))
);
alter table herdora.farm_members enable row level security;
create table herdora.farm_focus(
  session text primary key references sessions(id) on delete cascade,
  farm text not null references farms(owner),
  rowid bigint generated always as identity
);
alter table herdora.farm_focus enable row level security;
create table herdora.one_turns(
  id text primary key,
  owner text not null references farms(owner),
  actor text not null references users(id),
  session text not null references sessions(id) on delete cascade,
  animal text,
  question text not null,
  answer text not null,
  expires bigint not null,
  topic text not null default '',
  focus text not null default '{}',
  rowid bigint generated always as identity,
  foreign key(owner,animal) references animals(owner,id)
);
alter table herdora.one_turns enable row level security;
create table herdora.one_events(
  id text primary key,
  owner text not null references farms(owner),
  actor text not null references users(id),
  kind text not null,
  stage text not null,
  elapsed bigint not null default 0,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.one_events enable row level security;
create table herdora.applied_drafts(
  id text primary key,
  actor text not null references users(id),
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.applied_drafts enable row level security;
create table herdora.farm_links(
  owner text not null references farms(owner),
  animal text not null,
  enquiry text not null references enquiries(id),
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  primary key(owner,enquiry),
  foreign key(owner,animal) references animals(owner,id)
);
alter table herdora.farm_links enable row level security;
create table herdora.market_rules(
  scope text not null,
  country text not null,
  category text not null,
  rate bigint not null,
  rowid bigint generated always as identity,
  primary key(scope,country,category),
  check(rate between 0 and 100)
);
alter table herdora.market_rules enable row level security;
create table herdora.consent_limits(
  appointment text primary key references appointments(id),
  until_day text not null,
  rowid bigint generated always as identity
);
alter table herdora.consent_limits enable row level security;
create table herdora.one_meter(
  owner text not null references farms(owner),
  day text not null,
  calls bigint not null,
  rowid bigint generated always as identity,
  primary key(owner,day)
);
alter table herdora.one_meter enable row level security;
create table herdora.one_batches(
  id text primary key references applied_drafts(id),
  owner text not null references farms(owner),
  actor text not null references users(id),
  size bigint not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  check(size between 1 and 12)
);
alter table herdora.one_batches enable row level security;
create table herdora.batch_tasks(
  batch text not null references one_batches(id),
  task text not null unique references farm_tasks(id),
  rowid bigint generated always as identity,
  primary key(batch,task)
);
alter table herdora.batch_tasks enable row level security;
create table herdora.one_preferences(
  owner text not null references farms(owner),
  actor text not null references users(id),
  vet_cap bigint,
  supply_cap bigint,
  watch text,
  rowid bigint generated always as identity,
  primary key(owner,actor),
  foreign key(owner,watch) references animals(owner,id)
);
alter table herdora.one_preferences enable row level security;
create table herdora.feed_counts(
  id text primary key,
  owner text not null references farms(owner),
  actor text not null references users(id),
  revision bigint not null,
  day text not null,
  product text not null,
  stock bigint not null,
  daily bigint not null,
  lead bigint not null,
  buffer bigint not null,
  cost bigint not null,
  currency text not null,
  heads bigint not null,
  rowid bigint generated always as identity,
  unique(owner,revision),
  check(stock>=0 and daily>0 and cost>0 and heads>0)
);
alter table herdora.feed_counts enable row level security;
create table herdora.twin_plans(
  id text primary key,
  owner text not null references farms(owner),
  actor text not null references users(id),
  title text not null,
  body text not null,
  rowid bigint generated always as identity
);
alter table herdora.twin_plans enable row level security;
create table herdora.one_rounds(
  id text primary key references applied_drafts(id),
  owner text not null references farms(owner),
  actor text not null references users(id),
  day text not null,
  summary text not null,
  rowid bigint generated always as identity,
  unique(owner,day,summary)
);
alter table herdora.one_rounds enable row level security;
create table herdora.clinic_callbacks(
  appointment text not null references appointments(id),
  revision bigint not null,
  actor text not null references users(id),
  owner text not null,
  due text not null,
  outcome text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  primary key(appointment,revision),
  check(revision>0),
  check(owner in ('Desk','Vet')),
  check(outcome in ('Planned','Retry','Reached','Closed'))
);
alter table herdora.clinic_callbacks enable row level security;
create table herdora.resource_plans(
  owner text not null references users(id) on delete cascade,
  revision bigint not null,
  body text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  primary key(owner,revision)
);
alter table herdora.resource_plans enable row level security;
create table herdora.resource_devices(
  owner text not null references users(id) on delete cascade,
  resource text not null,
  id text not null unique,
  fingerprint text not null unique,
  issued bigint not null,
  rowid bigint generated always as identity,
  primary key(owner,resource)
);
alter table herdora.resource_devices enable row level security;
create table herdora.resource_readings(
  device text not null references resource_devices(id) on delete cascade,
  measured bigint not null,
  received bigint not null,
  amount double precision not null,
  rowid bigint generated always as identity,
  primary key(device,measured),
  check(amount>=0 and amount<=100000000)
);
alter table herdora.resource_readings enable row level security;
create table herdora.farm_items(
  owner text not null references farms(owner),
  id text not null,
  revision bigint not null,
  kind text not null,
  body text not null,
  author text not null references users(id),
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  primary key(owner,id,revision),
  check(revision>0)
);
alter table herdora.farm_items enable row level security;
create table herdora.farm_approvals(
  owner text not null references farms(owner),
  fingerprint text not null,
  actor text not null references users(id),
  body text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity,
  primary key(owner,fingerprint)
);
alter table herdora.farm_approvals enable row level security;
create table herdora.recovery_tokens(
  owner text primary key references users(id),
  fingerprint text not null unique,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.recovery_tokens enable row level security;
create table herdora.site_access(
  id text primary key,
  digest text not null,
  created text not null default to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD HH24:MI:SS'),
  rowid bigint generated always as identity
);
alter table herdora.site_access enable row level security;
create index h_1 on herdora.users(scope,role);
create index h_2 on herdora.appointments(farmer,animal);
create index h_3 on herdora.records(animal,day);
create index h_4 on herdora.notices(recipient,created);
create index h_5 on herdora.appointment_practices(practice,appointment);
create index h_6 on herdora.attachments(record);
create index h_7 on herdora.audit(target,created);
create index h_8 on herdora.staff(vet,practice);
create index h_9 on herdora.appointments(vet,animal,status);
create index h_10 on herdora.review_requests(vet,state,created);
create index h_11 on herdora.review_evidence(record);
create index h_12 on herdora.stripe_events(customer,created);
create index h_13 on herdora.records(kind,day,animal);
create index h_14 on herdora.farm_tasks(owner,done,due);
create index h_15 on herdora.cashbook(owner,day);
create index h_16 on herdora.action_drafts(expires);
create index h_17 on herdora.listings(supplier,state);
create index h_18 on herdora.enquiries(farmer,updated);
create index h_19 on herdora.enquiries(listing,state);
create index h_20 on herdora.farm_members(actor,status);
create index h_21 on herdora.one_turns(session,owner,actor,expires);
create index h_22 on herdora.one_events(owner,created);
create index h_23 on herdora.one_turns(expires);
create index h_24 on herdora.records(animal,kind,day);
create index h_25 on herdora.cashbook(owner,animal,day);
create index h_26 on herdora.appointments(farmer,animal,start);
create index h_27 on herdora.farm_tasks(owner,animal,due,title);
create index h_28 on herdora.twin_plans(owner,actor);
create index h_29 on herdora.resource_readings(received);
create index h_30 on herdora.farm_items(owner,kind,id,revision);
create index h_31 on herdora.farm_items(owner,rowid);
create index h_32 on herdora.farm_items(author);
create index h_33 on herdora.farm_approvals(actor);
create index h_34 on herdora.animals(owner,herd);
create index h_35 on herdora.records(author);
create index h_36 on herdora.sessions(principal);
create index h_37 on herdora.sessions(current_user_id);
create index h_38 on herdora.clinic_callbacks(actor);
create index h_39 on herdora.one_turns(owner,animal);
create index h_40 on herdora.one_turns(actor);
create index h_41 on herdora.one_turns(owner,actor,session,rowid);
create index h_42 on herdora.one_events(actor);
create index h_43 on herdora.one_events(owner,stage);
create index h_44 on herdora.messages(appointment,rowid);
create index h_45 on herdora.messages(author);
create index h_46 on herdora.farm_tasks(owner,animal);
create index h_47 on herdora.enquiries(farmer,state);
create index h_48 on herdora.animals(owner,rowid);
create unique index reserve on herdora.appointments(vet,start) where status not in ('Cancelled','Declined','No-show');
create unique index reserve_animal on herdora.appointments(animal,start) where status not in ('Cancelled','Declined','No-show');
create unique index one_follow_up on herdora.record_links(original) where relation='Follow-up';
revoke all on all tables in schema herdora from public,anon,authenticated;
revoke all on all sequences in schema herdora from public,anon,authenticated;
alter default privileges in schema herdora revoke all on tables from public,anon,authenticated;;
