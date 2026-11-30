-- Run with psql on the approved production target after reviewing the client source.
\set ON_ERROR_STOP on
set reenusri.catalogue_initialization = 'production';
\ir ../seed.sql
reset reenusri.catalogue_initialization;
