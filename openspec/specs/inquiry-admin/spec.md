# inquiry-admin Specification

## Purpose
Let the admin see and delete inquiries, and keep the customer data in them no longer than 12 months. Implemented in `src/app/admin/inquiries/` and `src/lib/inquiry/`.
## Requirements
### Requirement: Inquiry log
`/admin/inquiries` SHALL list inquiries newest first with company, dates, status and contact details, behind the admin check.

#### Scenario: Failed delivery
- **WHEN** an inquiry failed to send
- **THEN** it is marked so in the list

#### Scenario: Not the admin
- **WHEN** the request has no valid Access token outside local development
- **THEN** the page is not found and no action runs

### Requirement: Deletion and retention
The admin SHALL be able to delete an inquiry, and a daily job SHALL delete inquiries created more than 12 months ago.
Referral events SHALL remain.

#### Scenario: Old inquiry
- **WHEN** the job runs on 2028-03-02 and an inquiry was created on 2027-03-01
- **THEN** it is deleted and its referral event stays

