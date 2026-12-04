# Permissions are recomputed from the DB on every request, not stored in the JWT

The access token holds only the identity and the audience; a staff member's permissions are computed from their current role, read from the DB on every admin request. We accept one extra query per request so that locking a staff member or changing their role takes effect immediately, instead of waiting for the access token (15 minutes) to expire. Do not "optimise" by putting permissions into the token.
