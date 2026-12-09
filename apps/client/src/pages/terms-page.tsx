import { Link } from "react-router";
import { LegalLayout, List, type LegalSection } from "@/components/legal-layout";
import { LEGAL } from "@/lib/legal";

const linkClass = "text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink";

const sections: LegalSection[] = [
  {
    id: "acceptance",
    title: "Accepting these terms",
    body: (
      <p>
        By creating an account or using {LEGAL.productName}, you agree to these terms and to our{" "}
        <Link to="/privacy" className={linkClass}>
          Privacy Policy
        </Link>
        . If you do not agree, please do not use the service.
      </p>
    ),
  },
  {
    id: "service",
    title: "What hireme does",
    body: (
      <p>
        hireme helps you track your job search. With your permission it reads job-related emails in
        your Gmail account and organizes them into a pipeline of applications. You can also add and
        edit applications yourself. Features may change as we improve the product.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <List>
        <li>You need a Google account to sign in, and you must be at least 16 years old</li>
        <li>You are responsible for activity on your account and for keeping your Google account secure</li>
        <li>Let us know at {LEGAL.contactEmail} if you think your account has been misused</li>
      </List>
    ),
  },
  {
    id: "google-access",
    title: "Access to your Google account",
    body: (
      <>
        <p>
          You grant hireme permission to read messages in your Gmail account so it can find and
          track job applications. hireme never sends, deletes or modifies your email.
        </p>
        <p>
          You can revoke this access at any time from your{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer" className={linkClass}>
            Google account permissions
          </a>
          . Without it, automatic tracking stops, but anything you add by hand keeps working.
        </p>
      </>
    ),
  },
  {
    id: "your-content",
    title: "Your content",
    body: (
      <p>
        The applications, notes and other details in your account belong to you. You give us
        permission to store and process them only so we can provide the service to you. We do not
        claim ownership of them.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to:</p>
        <List>
          <li>Use hireme to break the law or infringe anyone's rights</li>
          <li>Connect an email account you are not authorized to access</li>
          <li>Try to get into other users' data or disrupt the service</li>
          <li>Reverse engineer, scrape or resell the service</li>
        </List>
      </>
    ),
  },
  {
    id: "accuracy",
    title: "Accuracy of tracking",
    body: (
      <p>
        hireme reads emails automatically and can make mistakes, such as missing an email, reading
        a status wrongly or matching an email to the wrong application. Always check important
        details, such as interview times and deadlines, in the original email. hireme is an
        organizing tool, not a substitute for your own records.
      </p>
    ),
  },
  {
    id: "termination",
    title: "Ending your account",
    body: (
      <p>
        You can delete your account at any time from your account settings, which removes your data
        as described in the Privacy Policy. We may suspend or close accounts that break these terms,
        and will tell you why unless the law prevents us.
      </p>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    body: (
      <p>
        hireme is provided "as is" and "as available", without warranties of any kind, to the extent
        the law allows. We do not guarantee that the service will be uninterrupted or error-free, or
        that it will help you get a job.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <p>
        To the extent the law allows, {LEGAL.entityName} is not liable for indirect, incidental or
        consequential losses, including missed opportunities or deadlines, arising from your use of
        hireme. Our total liability for any claim is limited to the amount you paid us in the 12
        months before the claim, or USD 50 if you have not paid us.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms. If a change is material we will tell you by email or in the app
        before it takes effect. Continuing to use hireme after that means you accept the new terms.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law",
    body: (
      <p>
        These terms are governed by the laws of {LEGAL.governingLaw}. Any dispute will be handled by
        the courts there, unless the law where you live gives you the right to bring it locally.
      </p>
    ),
  },
];

export function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      intro={
        <p>
          These terms are an agreement between you and {LEGAL.entityName}, who operates{" "}
          {LEGAL.productName}. They are written to be read, so please do.
        </p>
      }
      sections={sections}
    />
  );
}
