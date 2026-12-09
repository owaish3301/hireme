import { Link } from "react-router";
import { Callout, LegalLayout, List, Strong, type LegalSection } from "@/components/legal-layout";
import { LEGAL } from "@/lib/legal";

const sections: LegalSection[] = [
  {
    id: "summary",
    title: "The short version",
    body: (
      <>
        <Callout>
          We read your email to find job applications. We do not store your emails. We keep only
          the job details we pull out of them, and you can delete those at any time.
        </Callout>
        <List>
          <li>Emails are processed in memory and discarded once the job details are extracted</li>
          <li>Messages that are not about a job application are skipped and never saved</li>
          <li>We never send, delete, label or change anything in your mailbox</li>
          <li>We do not sell your data or use it for advertising</li>
          <li>We do not use your Gmail data to train general-purpose AI models</li>
        </List>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <p>
          <Strong>Account details from Google.</Strong> When you sign in with Google we receive
          your name, email address, profile picture and a unique Google account identifier. We use
          these to create and identify your account.
        </p>
        <p>
          <Strong>Job application details.</Strong> For each application we store the company,
          role, status and, when available, the job link, location, work mode, salary range,
          deadline and the date the status changed. These come either from you or from job emails
          we process.
        </p>
        <p>
          <Strong>Things you add yourself.</Strong> Notes, job descriptions and resume details you
          enter in hireme.
        </p>
        <p>
          <Strong>Session data.</Strong> To keep you signed in we store a hashed sign-in token,
          when it was issued and when it expires.
        </p>
      </>
    ),
  },
  {
    id: "gmail",
    title: "How we use your Gmail data",
    body: (
      <>
        <p>
          With your permission, hireme reads messages in your Gmail account to find emails related
          to job applications, such as confirmations, interview invitations, assessments, offers
          and rejections.
        </p>
        <List>
          <li>Each message is fetched and processed in memory to decide whether it is about a job application</li>
          <li>If it is, we extract only the details listed above, such as company, role and status</li>
          <li>The email itself, including its body, attachments, sender and recipients, is not written to our database or logs</li>
          <li>If it is not about a job application, it is discarded straight away</li>
        </List>
        <p>
          Gmail access is used only to provide and improve the job tracking you see in hireme. No
          person at {LEGAL.productName} reads your email, except where you ask us to for support,
          where it is needed for security, or where the law requires it.
        </p>
        <Callout>
          {LEGAL.productName}'s use and transfer of information received from Google APIs to any
          other app will adhere to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-ink/30 underline-offset-2 hover:decoration-ink"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </Callout>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How we use your information",
    body: (
      <List>
        <li>To run your account and show you your application pipeline</li>
        <li>To keep your applications up to date from new job emails</li>
        <li>To keep the service secure, prevent abuse and fix problems</li>
        <li>To contact you about your account or changes to these policies</li>
        <li>To meet legal obligations</li>
      </List>
    ),
  },
  {
    id: "sharing",
    title: "Who we share it with",
    body: (
      <>
        <p>We do not sell your personal information. We share it only:</p>
        <List>
          <li>
            With service providers that host and run hireme for us, such as cloud hosting and
            database providers, under contracts that limit their use of your data to providing
            that service
          </li>
          <li>When required by law, or to protect the rights and safety of our users or others</li>
          <li>
            As part of a merger or acquisition, in which case the new owner remains bound by this
            policy
          </li>
        </List>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <>
        <p>
          Email content is not retained. Job application details, notes and account information are
          kept for as long as your account exists.
        </p>
        <p>
          When you delete your account, your profile, applications, notes, history and sessions are
          deleted from our database. Copies in backups are removed as those backups expire.
        </p>
      </>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices and rights",
    body: (
      <>
        <List>
          <li>Edit or delete any application or note at any time</li>
          <li>Delete your account and its data from your account settings</li>
          <li>
            Revoke hireme's access to your Google account at any time from your{" "}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink"
            >
              Google account permissions
            </a>
          </li>
          <li>Ask us for a copy of your data, or to correct it</li>
        </List>
        <p>
          Depending on where you live, you may have further rights under laws such as India's
          Digital Personal Data Protection Act, 2023, the GDPR or the CCPA. Write to {LEGAL.contactEmail} and we will respond within 30 days.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Data is encrypted in transit. Sign-in tokens are stored only as hashes and expire
        automatically. Access to production systems is limited to the people who need it. No
        system is perfectly secure, so we cannot guarantee absolute security, but we will tell you
        promptly if a breach affects your data.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We use only the cookies needed to sign you in and keep you signed in securely. We do not use
        advertising or cross-site tracking cookies.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: <p>hireme is not intended for anyone under 16, and we do not knowingly collect their data.</p>,
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        If we make material changes, we will tell you by email or in the app before they take
        effect. The date at the top of this page shows when it was last updated. See also our{" "}
        <Link to="/terms" className="text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink">
          Terms of Service
        </Link>
        .
      </p>
    ),
  },
];

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what {LEGAL.productName}, operated by {LEGAL.entityName}, collects
          when you use it, what we do with it, and the control you have over it.
        </p>
      }
      sections={sections}
    />
  );
}
