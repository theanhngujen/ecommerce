# The audit log is append-only and written in the same transaction as the business change

Every change that needs auditing (prices, staff, products, viewing documents...) writes its audit record in the same DB transaction as the change itself, and there is no way to edit or delete audit records. We do not write audit asynchronously (through a queue or events), because then a change could succeed and leave no trace, or leave a trace for a change that was rolled back; in exchange, every service that writes business data must take the transaction and call audit inside it.
