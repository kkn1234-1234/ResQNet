create extension if not exists postgis;
alter table locations add column point_geo geography(Point,4326) generated always as (ST_SetSRID(ST_MakePoint(lng,lat),4326)::geography) stored;
create index location_geo on locations using gist(point_geo);
