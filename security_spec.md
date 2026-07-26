# Security Specifications for EletroRefrigeração

This document defines the security boundaries, data invariants, and "Dirty Dozen" payloads to verify that the Firestore security rules are mathematically robust and secure against unauthorized operations.

## 1. Data Invariants

1. **Multi-Tenancy Isolation**: No company, client, receipt, employee, transaction, or technical visit can be read or written by unauthenticated users.
2. **Identity Integrity**: For standard writes, the user must be authenticated. Users cannot modify security fields or role values without administrative verification.
3. **Relational Integrity**:
   - A `Receipt` must reference a valid `companyId` and `clientId`.
   - A `TechnicalVisit` must reference a valid `companyId`, `clientId`, and optionally `employeeId`.
   - A `Transaction` must reference a valid `companyId`.
4. **Temporal Integrity**: Timestamps like `createdAt` must match `request.time` during creation, and `updatedAt` must match `request.time` on updates.
5. **Aesthetic/Content Safety**: Document and field sizes (e.g. ID, name, notes) must be strictly bounded to prevent resource starvation or "Denial of Wallet" attacks.

## 2. The "Dirty Dozen" Malicious Payloads

The following payloads represent malicious attempts to bypass identity, integrity, and authorization checks. The security rules are configured to reject all of these.

### Payload 1: Identity Spoofing (Creating a company for another user or bypassing authentication)
* **Attempt**: Write a company document when unauthenticated.
* **Target Path**: `/companies/malicious-co`
* **Payload**: `{"id": "malicious-co", "name": "Fake Co", "createdAt": "2026-07-15T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 2: Value Poisoning (Injecting an oversized string to cause Denial of Wallet)
* **Attempt**: Creating a Client with a 1MB string in `name`.
* **Target Path**: `/clients/malicious-client`
* **Payload**: `{"id": "malicious-client", "name": "<1MB String...>", "phone": "123", "email": "a@a.com", "address": "St", "createdAt": "2026-07-15T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 3: Unauthorized Privilege Escalation (Self-Assigned Admin Role)
* **Attempt**: Creating an Employee document with administrative `accessRole` when not authorized.
* **Target Path**: `/employees/malicious-emp`
* **Payload**: `{"id": "malicious-emp", "name": "Hacker", "phone": "123", "email": "hacker@hacker.com", "role": "Hacker", "companyId": "co1", "accessRole": "admin", "createdAt": "2026-07-15T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 4: Orphaned Record Creation (Creating a Receipt without a Company)
* **Attempt**: Write a receipt referencing an invalid or non-existent `companyId`.
* **Target Path**: `/receipts/orphaned-receipt`
* **Payload**: `{"id": "orphaned-receipt", "receiptNumber": "001", "companyId": "", "clientId": "client123", "amount": 100, "date": "2026-07-15", "description": "Orphaned", "paymentMethod": "Cash", "status": "pending", "createdAt": "2026-07-15T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 5: Temporal Fraud (Forging `createdAt` field)
* **Attempt**: Creating a company where `createdAt` is a hardcoded future date instead of `request.time`.
* **Target Path**: `/companies/co1`
* **Payload**: `{"id": "co1", "name": "Valid Name", "document": "123", "phone": "123", "email": "a@a.com", "address": "St", "createdAt": "2030-01-01T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 6: Shadow Update (Injecting unknown "ghost" fields to bypass schema checks)
* **Attempt**: Updating a client and injecting an extra `hackedField` to bypass validation.
* **Target Path**: `/clients/client123`
* **Payload**: `{"id": "client123", "name": "Client Name", "phone": "123", "email": "a@a.com", "address": "St", "createdAt": "2026-07-15T12:00:00Z", "hackedField": "shadow-data"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 7: Terminal State Lock Bypass
* **Attempt**: Changing the amount of a completed/delivered receipt (terminal state).
* **Target Path**: `/receipts/receipt123`
* **Attempted Update**: Changing `amount` from `100` to `50` when the original status is `delivered` or `completed`.
* **Expected**: `PERMISSION_DENIED`

### Payload 8: Path ID Poisoning (Resource Poisoning)
* **Attempt**: Specifying a 10KB string as the document ID for a client.
* **Target Path**: `/clients/<10KB string...>`
* **Payload**: `{"id": "long-id-client", "name": "Valid Client", "phone": "123", "email": "a@a.com", "address": "St", "createdAt": "2026-07-15T12:00:00Z"}`
* **Expected**: `PERMISSION_DENIED`

### Payload 9: Unauthorized Cash Flow Modification
* **Attempt**: Modifying or deleting a past transaction from another company.
* **Target Path**: `/transactions/tx123`
* **Expected**: `PERMISSION_DENIED`

### Payload 10: Email Spoofing Attack
* **Attempt**: Spoofing admin rights by logging in with unverified email addresses.
* **Target Path**: Private administrative actions.
* **Expected**: `PERMISSION_DENIED`

### Payload 11: Unbounded Array Invariant Attack
* **Attempt**: Forcing database latency by sending a 10,000 item list or array on a receipt field.
* **Target Path**: `/receipts/receipt123`
* **Payload**: `{"budgetItems": [<10,000 items...>], ...}`
* **Expected**: `PERMISSION_DENIED`

### Payload 12: Blanket Database scraping / Client Delegation query bypass
* **Attempt**: Requesting `/clients` collection list query without specifying active user filters or valid session constraints.
* **Expected**: `PERMISSION_DENIED`

## 3. Test Structure

Verification tests will simulate the Firestore environment using security unit tests to ensure that all read and write rules are fully enforced.
