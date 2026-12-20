/** Terms of Service and Privacy Policy text (the /terms and /privacy pages and their build-time snapshots). */
import { CONTACT } from "@/lib/siteFacts";

export const UPDATED = "20 December 2026";

export type Section = { h: string; p: (string | string[])[] };

export function termsSections(email: string): Section[] {
  return [
    { h: "1. Who we are", p: [
      "JMSURF Garage is a cloud garage management service provided by JMSURF Technologies, Devan Plaza, 5th Floor, Westlands, Nairobi, Kenya (\"we\", \"us\"). JMSURF TECHNOLOGIES LTD is registered with the Office of the Data Protection Commissioner (ODPC) as a Data Controller and Data Processor, registration no. 194-9812-26EB. These terms apply to everyone who creates a business or uses one (\"you\").",
    ] },
    { h: "2. Your account", p: [
      "You must give accurate details when you sign up and keep your password private. You are responsible for everything done under your company, including by staff you add.",
      "The person who creates a business is its owner. The owner decides who else can use it and what they can do.",
    ] },
    { h: "3. Free trial and packages", p: [
      "New companies get a 14-day free trial. After the trial you need an active package to keep using the service. Package prices are shown in Kenyan shillings (KES) on our website and inside the app.",
      "Packages are paid in advance for the period you choose. You can renew, change or stop your package at any time; stopping takes effect at the end of the period you have paid for. Payments already made are not refunded unless the law requires it.",
      "If a package is not renewed, we remind you by email and in the app before and after the renewal date. After the grace period, paid features may pause until you renew. Your data is kept so you can pick up where you left off, and you can ask us for a copy of it at any time.",
    ] },
    { h: "4. Payments you take from customers", p: [
      "When you accept mobile money or card payments through the app, the money is paid by the customer to the account you set up (for example your M-Pesa Till or Paybill, bank or Paystack account) through the payment provider. The provider's own terms and charges apply to those payments.",
      "You are responsible for the prices you charge, the taxes you collect and the receipts you issue.",
    ] },
    { h: "5. Acceptable use", p: [
      "Do not use the service for anything unlawful, to sell illegal goods, to send spam, or to try to access other companies' data or disrupt the service.",
      "We may suspend a business that breaks these rules or puts other users at risk. Where we can, we will tell you first and give you a chance to fix the problem.",
    ] },
    { h: "6. Our service and intellectual property", p: [
      "JMSURF Garage, its software, design, screens, documents, templates, text, graphics, logos and the names JMSURF and JMSURF Garage belong to JMSURF Technologies or our licensors and are protected by copyright, trade mark and other laws in Kenya and elsewhere.",
      "While your package is active we give you a limited, non-exclusive, non-transferable right to use the service for your own business. Nothing in these terms transfers ownership of the service to you.",
    ] },
    { h: "7. What you may not do", p: [
      "You agree not to, and not to let anyone else:",
      [
        "copy, reproduce, modify, translate or create works based on the service, its screens, documents, templates or text, except your own business documents produced by the app;",
        "reverse engineer, decompile, disassemble or try to find the source code, structure or methods of the service, except where the law expressly allows it despite this term;",
        "use the service, your account or any information from it to design, build or improve a product or service that competes with JMSURF Garage, or to copy its features, layouts or workflows;",
        "access the service with robots, scrapers or automated tools other than our published API, or overload, probe or test its security without our written permission;",
        "publish benchmarks, comparisons or screenshots of the service for marketing a competing product;",
        "resell, rent, sub-license, share accounts outside your company, or offer the service to others as a bureau, unless we agree in writing (for example as a JMSURF partner);",
        "remove or hide any notice of ours, including \"Powered by JMSURF TECHNOLOGIES\" where it appears;",
        "frame or mirror the service, or use our names or logos in a way that suggests we endorse you.",
      ],
      "Breaking this section is a serious breach. We may suspend or close the account straight away and take any action the law allows.",
    ] },
    { h: "8. Data you bring in", p: [
      "When you import data or connect another system (for example through Move-in), you confirm you are allowed to use that data and to give us access to it. You are responsible for following the other system's terms. We only read what is needed to bring your records across.",
    ] },
    { h: "9. Your data", p: [
      "Your business data belongs to you. You can export it at any time from Settings. We only use it to provide and improve the service, as explained in our Privacy Policy.",
      "If you close your company account we archive it: nothing is deleted, sign-in stops, and you or we can restore it later. You can ask us to delete it permanently.",
    ] },
    { h: "10. Confidentiality and feedback", p: [
      "Each of us keeps the other's non-public information confidential and uses it only for this service. Ideas or suggestions you send us may be used freely to improve JMSURF Garage, without any obligation to you.",
    ] },
    { h: "11. Data protection", p: [
      "We process personal data under the Kenya Data Protection Act, 2019 and the Data Protection (General) Regulations, 2021: as a controller for account, billing and support details, and as a processor for the personal data in your business records (your customers, suppliers and staff). Details are in our Privacy Policy.",
      "As your processor we: process your business records only on your instructions and only to run the service; keep them confidential and limit access to authorised staff; protect them with the security measures described in the Privacy Policy; use only the providers listed there, under written agreements; help you answer requests from the people whose data you hold; tell you without delay about a personal data breach that affects your data; and, when you leave, let you export your data and then delete it on request, except records the law requires us to keep.",
      "You are the controller of your business records. You are responsible for having a lawful basis to collect them, for telling your customers and staff how their data is used, and for having consent before you send them marketing SMS, email or WhatsApp messages.",
    ] },
    { h: "12. Availability", p: [
      "We work hard to keep JMSURF Garage running and to back up data, and the app keeps selling offline when your internet drops. We cannot promise the service will never be interrupted, for example during maintenance or problems with internet or payment providers.",
    ] },
    { h: "13. Liability and indemnity", p: [
      "The service is provided as it is. To the extent the law allows, we are not liable for indirect losses such as lost profits, and our total liability for any claim is limited to the fees you paid us in the three months before the claim.",
      "You will cover our reasonable losses and costs from claims that arise from your business, your data or your breach of these terms.",
    ] },
    { h: "14. Suspension and ending", p: [
      "You may close your company at any time from Settings. If a package is unpaid, we notify you first and may pause paid features after the grace period. We may suspend or close a company that breaks these terms or puts the service or other users at risk. After closing, sections 6, 7, 10 and 13 continue to apply.",
    ] },
    { h: "15. Changes", p: [
      "We may update these terms. If a change is significant we will tell business owners by email or in the app before it takes effect. Continuing to use the service after that means you accept the new terms.",
    ] },
    { h: "16. Law, disputes and contact", p: [
      "These terms are governed by the laws of Kenya. We will first try to settle any dispute by talking in good faith; if that fails within 30 days, the courts of Nairobi have jurisdiction.",
      "These terms are the whole agreement between us about the service. If any part cannot be enforced, the rest still applies. You may not transfer your rights under them without our written consent.",
      `Questions? Email ${email}, call or WhatsApp ${CONTACT.phone}, or visit us at ${CONTACT.address}.`,
    ] },
  ];
}

export function privacySections(email: string): Section[] {
  return [
    { h: "1. Who we are", p: [
      `JMSURF Garage is provided by JMSURF TECHNOLOGIES LTD ("JMSURF", "we"), ${CONTACT.address}. We are registered with the Office of the Data Protection Commissioner (ODPC) as a data controller and a data processor, registration number 194-9812-26EB (valid to November 2028).`,
      `Questions or requests about your data: ${email} or ${CONTACT.phone}.`,
    ] },
    { h: "2. Our role", p: [[
      "We are the controller for your account, sign-in, billing and support details, and for how you use our website.",
      "We are a processor for the records a business keeps in JMSURF Garage about its own customers, suppliers and staff. The business is the controller of that data. We process it only on the business's instructions and only to run the service; we do not use it for our own purposes and we never sell it. If you are a customer of a business that uses JMSURF Garage, please contact that business first; if you contact us, we pass your request on and help them answer it.",
    ]] },
    { h: "3. What we collect", p: [[
      "Account details: names, email addresses, phone numbers and passwords (stored encrypted) of business owners and staff.",
      "Business details: company name, address, tax ID, logo, branches and settings.",
      "Business records you create: products, stock, sales, receipts, invoices, quotes, expenses, suppliers, payroll and staff records, shifts and customers, including customer names, phone numbers, credit and loyalty balances.",
      "Vehicle and job details: registration numbers, make, model, mileage, photos, inspections, job cards, insurance claims and service history, linked to the vehicle owner or driver.",
      "Messages sent through the service: SMS, email and WhatsApp messages to your customers, and their replies.",
      "Payment information: amounts, phone numbers and references needed to send payment prompts and confirm payments. We do not store card numbers.",
      "Questions you ask Garage AI and files you attach to it, if you use it.",
      "Technical data: device and browser type, IP address, pages used, sign-in records and error reports, so we can keep the service secure and fix problems.",
    ]] },
    { h: "4. Why we use it and our lawful basis", p: [[
      "To provide the service you signed up for: keep your books and records, run the apps you switch on, and print and send documents (performance of our contract with you).",
      "To take and confirm payments, bill your package, and keep accounting and tax records (contract, and our legal obligations under Kenyan tax law).",
      "To keep accounts secure, prevent fraud and abuse, fix errors and improve the service (our legitimate interests, which we balance against your rights).",
      "To send service messages about your account, such as receipts, security alerts and renewal reminders (contract).",
      "To send marketing about JMSURF products: only with your consent or, for existing customers, about similar services with a free opt-out in every message.",
      "Optional features such as Garage AI and WhatsApp linking are used only when you switch them on (your consent, which you can withdraw by switching them off).",
    ]] },
    { h: "5. Who we share it with", p: [
      "We do not sell personal data. We share only what is needed, with providers bound by written agreements to protect it and use it only to provide their service to us:",
      [
        "JMSURF's own servers in a data centre in Nairobi, Kenya (our primary hosting).",
        "Cloudflare, Inc.: network security, DNS and content delivery (all traffic to our sites passes through Cloudflare's network), and Cloudflare R2 storage for encrypted backups.",
        "Email delivery: our own mail relay and Brevo (Sendinblue SAS, European Union).",
        "SMS: JMSURF SMS, which delivers messages through licensed Kenyan mobile network operators and SMS aggregators. WhatsApp: JMSURF CHAT, or Meta's WhatsApp Business platform if you connect your own WhatsApp Business account.",
        "Payment providers you connect, such as M-Pesa through JMSURF PAY, Paystack, Pesapal, Flutterwave or Stripe: only what is needed to take and confirm the payment.",
        "Anthropic, PBC (United States), the AI provider for Garage AI, only when you use it (see section 6).",
        "The Kenya Revenue Authority, through JMSURF Tax, when you switch on eTIMS invoicing.",
        "Courts, regulators or the police, where the law requires it.",
      ],
    ] },
    { h: "6. Garage AI", p: [
      "Garage AI is optional. When you ask it something, your question, any file you attach and the records it reads to answer you (only records you are already allowed to see) are sent to Anthropic, PBC in the United States to produce the answer. Garage AI only reads; it never changes anything without your confirmation. We do not use your data to train AI models, and Anthropic's commercial terms do not allow it to train its models on data sent through its API.",
    ] },
    { h: "7. Where your data is kept and transfers outside Kenya", p: [
      "Your data is stored and processed mainly on JMSURF's own servers in Nairobi, Kenya. Some copies and services are outside Kenya:",
      [
        "a standby copy in the United Kingdom, copied over an encrypted link to a locked-down server only JMSURF can access, and used only to restore service after a disaster;",
        "encrypted backups in Cloudflare R2 object storage (encrypted before upload; the keys are held by JMSURF, not Cloudflare);",
        "Cloudflare's network, which may route traffic through data centres outside Kenya;",
        "email through Brevo in the European Union;",
        "Garage AI requests to Anthropic in the United States, only if you use Garage AI.",
      ],
      "We make these transfers under section 48 of the Data Protection Act, 2019 and the Data Protection (General) Regulations, 2021: each provider is bound by a written contract with data-protection safeguards, data is encrypted in transit (TLS) and backups are encrypted at rest, access is limited to authorised JMSURF staff, and the transfer is needed to run, secure and back up the service you asked for. We can give the ODPC proof of these safeguards on request.",
    ] },
    { h: "8. How long we keep it", p: [[
      "Account and business data: while your company account is active. If you close it, we archive it rather than delete it, so it can be restored or exported later. If you want it permanently deleted, email us and we will do so.",
      "Invoices, payments and other tax records: at least five years, as the Tax Procedures Act, 2015 requires, even after an account is deleted.",
      "Sign-in and security logs: only as long as needed to protect the service.",
      "Backups: deleted as they expire in the normal backup cycle.",
    ]] },
    { h: "9. Security", p: [
      "Each company's data is kept separate and access is controlled by staff roles. Every connection is encrypted (TLS), backups are encrypted, two-step sign-in is available, and sign-ins and important actions are logged. If a personal data breach is likely to harm you, we notify the ODPC within 72 hours and tell the affected businesses and people without delay.",
    ] },
    { h: "10. Your rights", p: [
      "Under the Data Protection Act, 2019 you have the right to:",
      [
        "be told how your data is used;",
        "get a copy of your data (access);",
        "have wrong or misleading data corrected;",
        "have data deleted where we no longer need it or have no lawful basis to keep it;",
        "object to processing, including at any time to direct marketing, and ask us to restrict processing;",
        "receive your data in a common machine-readable format and move it to another provider (portability); business owners can export their data from Settings at any time;",
        "not be subject to a decision based solely on automated processing that significantly affects you;",
        "withdraw consent at any time, without affecting processing done before.",
      ],
      `To use these rights, email ${email} or call ${CONTACT.phone}. We may ask you to confirm who you are. We reply without delay and within the time limits set by the Data Protection (General) Regulations, 2021, and it is free unless a request is clearly excessive. If you are a customer of a company that uses JMSURF Garage, you can also contact the business directly.`,
    ] },
    { h: "11. Marketing messages", p: [
      "We send marketing only with your consent, or to existing customers about similar JMSURF services with a free opt-out. You can stop at any time: reply STOP to a marketing SMS, click unsubscribe in a marketing email, or write to info@jmsurf.co.ke. Service messages such as receipts, security alerts and renewal reminders are not marketing and are still sent.",
      "Businesses that send SMS, email or WhatsApp marketing to their own customers through JMSURF Garage must have those customers' consent and must honour opt-outs.",
    ] },
    { h: "12. Cookies", p: [
      "JMSURF Garage uses only essential cookies and browser storage: to keep you signed in, protect forms and remember settings such as language and theme. We do not use advertising or cross-site tracking cookies, so there is no cookie banner. Cloudflare may count page views without cookies to protect and measure the site.",
      "A business may add its own analytics or advertising pixel to its own JMSURF Garage website. That business is responsible for those tools and for any consent they need.",
    ] },
    { h: "13. Children", p: [
      "JMSURF Garage is for businesses and adults. We do not knowingly collect personal data directly from children. If you think a child has given us personal data, contact us and we will delete it.",
    ] },
    { h: "14. Complaints", p: [
      `If you are unhappy with how we handle your data, please tell us first at ${email}. You also have the right to complain to the Office of the Data Protection Commissioner (ODPC) at www.odpc.go.ke.`,
    ] },
    { h: "15. Changes", p: [
      "We may update this policy. The date at the top shows when it last changed; important changes are announced to account holders in the app or by email.",
    ] },
  ];
}

