# Customers and staff are two separate authentication domains

Customers and staff live in separate tables (`customer`, `staff`), each domain's JWT is signed with its own audience, and `/api/admin/*` accepts only the staff audience. We do not use one shared `user` table with a role flag, because then a permission bug on the customer side could open a way into the admin, and the two domains have different lifecycles: customers sign up themselves and keep a 30-day session; staff are created by someone else and keep a 12-hour session. Refresh tokens rotate per family so a stolen and reused token is detected.

## Consequences

A person who is both a staff member and a shopper has two independent accounts, possibly with the same email.
