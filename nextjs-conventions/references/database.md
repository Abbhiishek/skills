# Database: migrations, timestamps, indexes, seed data

Read before changing the schema, writing queries or adding seed data.

- Schema changes go through migration files only, never by editing the database by hand.
- Store every timestamp in UTC, and say so in the name: `createdAtUtc`, `onboardedAtUtc`, `deletedAtUtc` (`created_at_utc` in SQL). Convert to the user's time zone only when rendering.
- Add an index for every column you filter, join or sort on in a hot path (see rule 2).
- Keep a seed script (`db:seed`) that loads realistic volumes of data, and update it when the schema changes, so every route can be checked against the 500 ms budget locally.
