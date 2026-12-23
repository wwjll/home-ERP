# Partners and warehouses

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| PTN-01 | Admins manage multiple partners. | Must | Stated | Implemented |
| PTN-02 | Each partner may operate multiple home warehouses. Each warehouse belongs to one partner. Each receipt, order, task and request names one warehouse; its stock entries retain that warehouse. Partners see their own warehouses. Admins see the records of every warehouse and change outbound orders only as OUT-07 allows. | Must | Stated | Implemented |
| PTN-05 | Each home warehouse records its address in North American format: street address, optional unit, city, province or state, and postal or ZIP code. The country (Canada or United States) follows from the province or state; Canadian postal codes are stored as `A1A 1A1`, US ZIP codes as `12345` or `12345-6789`. The display name is generated as `<partner alias> · <city>` and follows alias changes. Creating a partner account takes one or more home warehouses. Commercial warehouses are not recorded here: each outbound order names its destination (OUT-03). | Must | Stated | Implemented |
