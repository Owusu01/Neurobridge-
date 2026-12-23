# NeuroBridge launch kit

What people must do before real patients use NeuroBridge. The app's **Launch checklist** (log in as an administrator) shows what is done, and keeps public sign-ups closed until the required steps are finished.

The agreements here are drafts. Ask a lawyer in Ghana to review them before anyone signs. Replace everything in [brackets].

## The order to do it in

| Step | Who | Needs first |
| --- | --- | --- |
| 1. Register an organisation | You | Nothing |
| 2. Register with the Data Protection Commission | You | Step 1 |
| 3. Set up email | You | A web address (domain) |
| 4. Put the site online | You | Steps 1 and 3 |
| 5. Add qualified reviewers | You and a second administrator | Step 4 |
| 6. Confirm hospital details and sign agreements | You | Step 1 |
| 7. Add transport partners | You | Step 4 |
| 8. Open sign-ups | An administrator | Steps 2 to 5 |

Start step 6 early. Hospitals may take longest to decide.

## 1. Register an organisation

The Commission's guidance asks applicants for a business registration or incorporation certificate. Decide who will run NeuroBridge: a company, a company limited by guarantee (often used by charities), or a university or hospital project under its own registration. Ask the Office of the Registrar of Companies or a lawyer which fits. If this is a university project, ask your department whether it can act as the responsible organisation, and whether you need ethics approval.

## 2. Register with the Data Protection Commission

- Portal: https://app.dpc.gov.gh. Create an account, complete the profile, pay the fee, then download the certificate.
- Help: info@dpc.gov.gh or support@dpc.gov.gh, and 0256301533 for registration.
- The Commission's own page says a data controller who has not registered may not process personal data. Do not collect real people's details before this is done.
- The Commission's FAQ lists GH₵156 for small businesses and start-ups, and higher fees for larger ones. "Specialised industries" pay GH₵5,000. Because you handle health information, **ask which group you are in before you pay**.
- Registration must be renewed. The guidance says every two years. Go by the date on your certificate.

These facts came from search extracts of the pages at the end of this document, in December 2026. Check them on the site.

### Answers you can reuse

| Question | Answer |
| --- | --- |
| Name and address | [Organisation name, registration number, address] |
| Who the information is about | Donors, stroke survivors, caregivers, hospital representatives, reviewers and other team members |
| What is collected | Name, date of birth, phone, email, region and town. For requests: equipment needed, reason, whether a professional recommended it, and an optional medical document. For team members: professional registration number. Messages sent in the app |
| Sensitive information | Yes. Health information, given by the person or their caregiver, with their agreement |
| Children | Accounts are for adults of 18 and over. A caregiver may ask for someone younger, so a child's information may be included |
| Why | To check requests and donations, match them safely, arrange delivery and keep a record of decisions |
| Who receives it | Reviewers. Donors see only the item, town, urgency and a short text written by a reviewer. Transport partners get the delivery place and contact you give them. The hosting and email companies process it for us |
| Countries | Ghana, [Germany if you use the hosting file in this project], and [your email company's country] |
| Security | Encrypted connections, protected passwords, access by role, private documents open only to their owner and reviewers, a log of decisions and of documents opened, email confirmation, daily backups, sign-up limits |
| How long it is kept | Medical documents: 90 days after a request closes. Reason and patient name: one year after it closes. Notifications: one year. Accounts: until the person deletes them. Daily backups: seven days |

The app does the deletions above by itself. If you change a period, change it in `shared/operations.js` and on the Safety and privacy page.

After you register, enter the number, expiry date and privacy contact in the Launch checklist.

## 3. Set up email

You need a web address you own, such as `neurobridge.org`. A Gmail address will not work well as the sender.

1. Open an account with an email sending service. Brevo is one example. Its free plan allows 300 emails a day.
2. Add your web address there and copy the records it gives you (DKIM and DMARC) to where you bought the address.
3. Create an SMTP key.
4. Put them together as `smtp://LOGIN:KEY@HOST:587`. Encode special characters in the login: `@` becomes `%40`.

After step 4 of the plan, press **Send a test** in the Launch checklist. Never paste the key into a chat or a document.

## 4. Put the site online

`render.yaml` puts up the public demo, with sample data only. `render.live.yaml` is the set-up file for the real service on Render (render.com). Any host that runs Docker and keeps a disk also works.

1. Put the project in a private GitHub repository.
2. In Render, choose **New**, **Blueprint**, select the repository, and set **Blueprint Path** to `render.live.yaml`.
3. Enter `APP_URL` (your https:// address), `SMTP_URL` and `MAIL_FROM` when asked.
4. When it is running, open the service's shell and create the first administrator:

```
npm run user -- create-admin you@example.org "Your Name"
```

5. Log in with the temporary password and change it in Settings.
6. Open `https://your-address/api/my-address`, and compare it with the address a "what is my IP" site shows you. If they differ, raise `TRUST_PROXY` by one and try again. This makes the login limits work per person.

Cost: about US$7 a month for the smallest paid plan plus US$0.25 a month for each GB of disk (5 GB in the file). Confirm on Render's pricing page. The free plan cannot keep files.

### Backups

The app copies its database every day and keeps seven copies in `/data/backups/daily`. They are on the same disk, so once a week also run `npm run backup` in the shell and keep an encrypted copy somewhere else. That copy includes private documents.

To restore: stop the app, replace `/data/neurobridge.db` with the copy you want, delete `neurobridge.db-wal` and `neurobridge.db-shm` if they are there, and start it again. Practise this once before you open.

## 5. Add qualified reviewers

Two people must be involved, because nobody can record their own registration.

1. In **Team**, copy the invite link and send it to the person. They sign up and confirm their email.
2. Choose **Add someone** and enter their email.
3. Choose **Record a registration**. Contact the council yourself to check the number. Physiotherapists and occupational therapists in Ghana are registered by the Allied Health Professions Council. Doctors and nurses have their own councils.

Only someone with a current, checked registration can confirm that an item suits a patient. When it expires, the app stops them until it is renewed.

Ask your lead reviewer to approve the safety check lists in `shared/options.js` before you open. They are a sensible start, not a clinical standard.

### Draft: reviewer agreement

> I, [name], [profession], registration number [number], agree to review requests and equipment for NeuroBridge.
>
> 1. I will confirm an item as suitable only within my training, and only when I have enough information. If I need to see the person or the item, I will say so.
> 2. I will not treat, diagnose or advise patients through NeuroBridge.
> 3. I will keep everything I see confidential, during and after my time with NeuroBridge. I will open a medical document only when I need it for a review.
> 4. I will tell NeuroBridge straight away if my registration lapses or changes, or if I know the donor or patient personally.
> 5. I have [personal / organisation] professional indemnity cover: [details].
> 6. Either side can end this at any time in writing.
>
> Signed: ____________ Date: ____________ For NeuroBridge: ____________

## 6. Confirm hospital details and sign agreements

**Hospital agreements** in the app holds each hospital, a letter to copy, and a form to confirm each detail. Use the hospital's own published contact, not a number someone gives you.

### What to say when you call

> Good morning. My name is [name], from NeuroBridge. We run a free service that connects donated rehabilitation equipment with stroke survivors and hospitals. May I speak to the head of physiotherapy, or the public relations office?
>
> We list your hospital from public information. May I read you what we have, so you can correct it?

Then ask:

1. Is this the right public phone number and email?
2. Do you see stroke patients in physiotherapy? By referral only, or walk-in?
3. Do you have a stroke unit?
4. Who may agree to take part for the hospital? What do they need from us in writing?
5. May we keep the hospital in our directory?
6. Could you send us a photo of the building that we may use, by email? Keep that email as proof of permission.

Add the photo in **Hospital agreements**, under **Photo**. A verified hospital can also add its own. Do not take pictures from a hospital's website or social media without written permission.

### Check these first

| Hospital | Still unclear in public sources |
| --- | --- |
| 37 Military Hospital | Phone, website |
| Suntreso Government Hospital | Phone, website |
| Ho Teaching Hospital | Which phone number is current |
| University of Ghana Medical Centre | Opening hours |
| International Maritime Hospital | Stroke service, ownership type |
| Korle Bu Teaching Hospital | Number of stroke beds |
| Komfo Anokye Teaching Hospital | Whether a stroke unit is open now |
| The Bank Hospital | Whether there is a stroke unit |

### Draft: hospital agreement

> Between [organisation] ("NeuroBridge") and [hospital] ("the Hospital").
>
> 1. The Hospital names [name, position] to manage its NeuroBridge account, and will tell us if this changes.
> 2. The Hospital may list equipment it needs and receive donated items free of charge. It will not sell them.
> 3. NeuroBridge records a safety check before each delivery. The Hospital still inspects each item before using it with patients, and decides how it is used.
> 4. The Hospital will not enter patients' names or medical records in its requests.
> 5. NeuroBridge may show the Hospital's name, confirmed details and open requests in its directory. It may not use the logo without separate permission.
> 6. Each side handles personal information under the Data Protection Act, 2012 (Act 843), and tells the other quickly about any breach that affects them.
> 7. Neither side pays the other. Either side can end this at any time in writing.
>
> Signed for the Hospital: ____________ Name and position: ____________ Date: ____________
> Signed for NeuroBridge: ____________ Date: ____________

## 7. Add transport partners

Check the driver's licence, vehicle insurance and two references. Then add them in **Transport partners**. Donors can choose them, and anyone who needs help can ask your team. NeuroBridge does not pay drivers, so agree with each partner who pays and how.

### Draft: transport partner terms

> [Partner] agrees to:
>
> 1. Keep a valid driving licence and vehicle insurance, and show them each year.
> 2. Agree the price with the sender before collection, and charge nothing more.
> 3. Secure and protect the equipment, and report any damage the same day.
> 4. Hand it only to the person or department named, and never ask them for money that was not agreed.
> 5. Use names, phone numbers and addresses only for that delivery, then delete them.
>
> Signed: ____________ Date: ____________ For NeuroBridge: ____________

## If private information is exposed

1. **Stop it.** Suspend the account involved, or stop the site. Do not delete anything.
2. **Write down** what happened, when, whose information, and who noticed.
3. **Tell** the Data Protection Commission and the people affected as soon as you reasonably can. The Commission has a "Report a breach" page. Ask a lawyer about the exact duty under Act 843.
4. **Fix the cause**, and reset passwords if they may be involved.
5. **Review** it within two weeks, and write down what will change.

Person responsible: [name and phone]. Stand-in: [name and phone].

## Start small

Open with one hospital, one or two reviewers and one region for the first month. Review every match together each week before you add more.

## Sources

- [Commission: FAQs](https://dpc.gov.gh/help-faqs/), [registration](https://dpc.gov.gh/registration/), [portal](https://app.dpc.gov.gh/), [contact](https://app.dpc.gov.gh/contact), [compliance guidelines](https://dpc.gov.gh/wp-content/uploads/2025/07/GUIDELINES-TO-DEMONSTRATE-DATA-PROTECTION-COMPLIANCE.pdf), [report a breach](https://dpc.gov.gh/services/report-a-personal-data-breach/)
- [Allied Health Professions Council](https://moh.gov.gh/allied-health-professions-council/)
- [Render pricing](https://render.com/pricing), [Render set-up file reference](https://render.com/docs/blueprint-spec)
- [Brevo free plan](https://help.brevo.com/hc/en-us/articles/208580669)
